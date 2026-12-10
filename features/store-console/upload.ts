import { apiErrorMessage, type StoreApi } from "./api";

export const IMAGE_TYPES = ["image/jpeg", "image/jpg", "image/png", "image/webp", "image/avif"];
/** For file pickers: MIME types plus extensions, so .jpg/.jpeg/.jfif show up even where the OS maps them oddly. */
export const IMAGE_ACCEPT = "image/jpeg,image/png,image/webp,image/avif,.jpg,.jpeg,.jfif,.pjpeg,.pjp,.png,.webp,.avif";
export const MAX_IMAGE_BYTES = 8 * 1024 * 1024;

const TYPE_BY_EXTENSION: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  jfif: "image/jpeg",
  pjpeg: "image/jpeg",
  pjp: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  avif: "image/avif",
};

/**
 * The image's real MIME type. Browsers sometimes report a JPG as "" or "image/pjpeg"
 * (Windows file associations, .jfif, …), so fall back to the file extension.
 */
export function imageType(file: File): string | null {
  const reported = file.type.toLowerCase();
  if (reported === "image/jpg" || reported === "image/pjpeg") return "image/jpeg";
  if (IMAGE_TYPES.includes(reported)) return reported;
  // Only trust the extension when the browser couldn't tell (a renamed PDF still says application/pdf).
  if (reported && reported !== "application/octet-stream") return null;
  return TYPE_BY_EXTENSION[file.name.split(".").pop()?.toLowerCase() ?? ""] ?? null;
}

/** Same file, labelled with its real type so the backend and UploadThing accept it. */
function withImageType(file: File): File {
  const type = imageType(file);
  return !type || type === file.type ? file : new File([file], file.name, { type, lastModified: file.lastModified });
}
export const VIDEO_TYPES = ["video/mp4", "video/webm"];
export const MAX_VIDEO_BYTES = 200 * 1024 * 1024;

export function validateImage(file: File): string | null {
  if (!imageType(file)) return "Only JPG, PNG, WEBP or AVIF images";
  if (file.size > MAX_IMAGE_BYTES) return "Image must be 8MB or smaller";
  return null;
}

/** Presigned UploadThing upload straight from the browser. Resolves to the CDN URL. */
export async function uploadImage(api: StoreApi, original: File, onProgress?: (percent: number) => void): Promise<string> {
  const invalid = validateImage(original);
  if (invalid) throw new Error(invalid);
  const file = withImageType(original);

  let ticket;
  try {
    ticket = await api.getImageUploadTicket(file);
  } catch (e) {
    throw new Error(apiErrorMessage(e, "Could not start upload"));
  }

  const form = new FormData();
  for (const [key, value] of Object.entries(ticket.upload_fields)) form.append(key, value);
  form.append("file", file);

  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", ticket.upload_url, true);
    xhr.upload.onprogress = (e) => {
      // Hold at 99% while we wait for UploadThing to confirm the file.
      if (e.lengthComputable) onProgress?.(Math.min(99, Math.round((e.loaded / e.total) * 100)));
    };
    xhr.onload = () => (xhr.status === 200 || xhr.status === 204 ? resolve() : reject(new Error(`Upload failed (${xhr.status})`)));
    xhr.onerror = () => reject(new Error("Upload failed — check your connection"));
    xhr.send(form);
  });
  // S3 accepting the bytes isn't enough: until UploadThing registers the file, its URL serves an
  // "uploading…" HTML page that the CDN pull zone caches forever. Never hand out the URL before then.
  onProgress?.(99);
  try {
    await api.confirmImageUpload(ticket.key);
  } catch (e) {
    throw new Error(apiErrorMessage(e, "The image did not finish uploading. Please try again."));
  }
  onProgress?.(100);
  return ticket.file_url;
}

/** Server-side video upload (large screensaver files). */
export async function uploadVideo(
  api: StoreApi,
  token: string | null,
  file: File,
  onProgress?: (percent: number, phase: "uploading" | "processing") => void
): Promise<string> {
  if (!VIDEO_TYPES.includes(file.type)) throw new Error("Only MP4 or WEBM videos");
  if (file.size > MAX_VIDEO_BYTES) throw new Error("Video must be 200MB or smaller");

  const baseURL = (api.http.defaults.baseURL || "").replace(/\/$/, "");
  const form = new FormData();
  form.append("file", file);

  return new Promise<string>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${baseURL}${api.videoUploadUrl()}`, true);
    xhr.timeout = 20 * 60 * 1000;
    if (token) xhr.setRequestHeader("Authorization", `Bearer ${token}`);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress?.(Math.round((e.loaded / e.total) * 100), "uploading");
    };
    xhr.upload.onload = () => onProgress?.(100, "processing");
    xhr.onload = () => {
      try {
        const body = JSON.parse(xhr.responseText);
        if (xhr.status === 200 && body?.data?.file_url) return resolve(body.data.file_url);
        reject(new Error(body?.message || `Video upload failed (${xhr.status})`));
      } catch {
        reject(new Error(`Video upload failed (${xhr.status})`));
      }
    };
    xhr.onerror = () => reject(new Error("Video upload failed"));
    xhr.ontimeout = () => reject(new Error("Video upload timed out"));
    xhr.send(form);
  });
}

/** "royal_blue-sherwani.final.jpg" → "Royal Blue Sherwani Final" */
export function nameFromFilename(filename: string): string {
  return filename
    .replace(/\.[^.]+$/, "")
    .replace(/[_\-.]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .slice(0, 255);
}
