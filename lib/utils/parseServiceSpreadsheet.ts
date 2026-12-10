import { headerMatchesAliases } from "./parseSpreadsheet";

export type MappableServiceField =
  | "name"
  | "description"
  | "gender"
  | "service_type"
  | "category"
  | "sub_category"
  | "duration"
  | "price"
  | "image";

export const MAPPABLE_SERVICE_FIELDS: {
  value: MappableServiceField;
  label: string;
  required?: boolean;
}[] = [
  { value: "name", label: "Service Name", required: true },
  { value: "description", label: "Description", required: true },
  { value: "gender", label: "Gender", required: true },
  { value: "service_type", label: "Service Type", required: true },
  { value: "category", label: "Category", required: true },
  { value: "sub_category", label: "Sub-Category" },
  { value: "duration", label: "Duration", required: true },
  { value: "price", label: "Price", required: true },
  { value: "image", label: "Image URL" },
];

/** Service field → spreadsheet column index (reverse mapping). */
export type ServiceFieldMapping = Partial<Record<MappableServiceField, number>>;

const FIELD_ALIASES: Record<MappableServiceField, string[]> = {
  name: ["service name", "name", "service_name", "service"],
  description: ["description", "desc"],
  gender: ["gender"],
  service_type: ["service type", "service_type", "type"],
  category: ["category"],
  sub_category: ["sub-category", "sub category", "sub_category", "subcategory"],
  duration: ["duration", "time", "mins", "minutes"],
  price: ["price", "price (inr, tentative)", "price inr", "mrp", "cost"],
  image: ["image url", "image_url", "image", "url", "cdn"],
};

/** Auto-map service fields to spreadsheet column indices. */
export function guessServiceFieldMapping(headers: string[]): ServiceFieldMapping {
  const mapping: ServiceFieldMapping = {};
  const used = new Set<number>();

  for (const fieldDef of MAPPABLE_SERVICE_FIELDS) {
    const field = fieldDef.value;
    for (let index = 0; index < headers.length; index++) {
      if (used.has(index)) continue;
      if (headerMatchesAliases(headers[index], FIELD_ALIASES[field])) {
        mapping[field] = index;
        used.add(index);
        break;
      }
    }
  }

  return mapping;
}

export function isServiceFieldMappingComplete(mapping: ServiceFieldMapping): boolean {
  return MAPPABLE_SERVICE_FIELDS.filter((field) => field.required).every(
    (field) => mapping[field.value] !== undefined,
  );
}

export type MappedServiceRow = {
  name: string;
  description: string;
  gender: string;
  service_type: string;
  category: string;
  sub_category?: string;
  duration: string;
  price: string;
  image?: string;
};

export type ServiceImportPreviewRow = {
  rowNumber: number;
  service: MappedServiceRow | null;
  isValid: boolean;
  errors: string[];
};

export function buildServiceImportPreview(
  rows: string[][],
  mapping: ServiceFieldMapping,
): { rows: ServiceImportPreviewRow[]; validCount: number; invalidCount: number } {
  const required = MAPPABLE_SERVICE_FIELDS.filter((field) => field.required).map(
    (field) => field.value,
  );

  const previewRows: ServiceImportPreviewRow[] = rows.map((row, rowIndex) => {
    const get = (field: MappableServiceField) => {
      const idx = mapping[field];
      if (idx === undefined) return "";
      return (row[idx] ?? "").trim();
    };

    const service: MappedServiceRow = {
      name: get("name"),
      description: get("description"),
      gender: get("gender"),
      service_type: get("service_type"),
      category: get("category"),
      sub_category: get("sub_category") || undefined,
      duration: get("duration"),
      price: get("price"),
      image: get("image") || undefined,
    };

    const missing = required.filter((field) => !get(field));
    const errors = missing.length > 0 ? [`Missing: ${missing.join(", ")}`] : [];

    return {
      rowNumber: rowIndex + 2,
      service,
      isValid: errors.length === 0,
      errors,
    };
  });

  const validCount = previewRows.filter((row) => row.isValid).length;
  return {
    rows: previewRows,
    validCount,
    invalidCount: previewRows.length - validCount,
  };
}
