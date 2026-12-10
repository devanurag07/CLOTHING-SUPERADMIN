export type ProductImportField =
  | "skip"
  | "name"
  | "brand"
  | "description"
  | "gender"
  | "product_type"
  | "category"
  | "sub_category"
  | "quantity"
  | "price"
  | "image"
  | "currency";

export type MappableProductField = Exclude<ProductImportField, "skip" | "currency">;

export const PRODUCT_IMPORT_FIELDS: {
  value: ProductImportField;
  label: string;
  required?: boolean;
}[] = [
  { value: "skip", label: "Skip column" },
  { value: "name", label: "Product Name", required: true },
  { value: "brand", label: "Brand", required: true },
  { value: "description", label: "Description", required: true },
  { value: "gender", label: "Gender", required: true },
  { value: "product_type", label: "Product Type", required: true },
  { value: "category", label: "Category", required: true },
  { value: "sub_category", label: "Sub-Category" },
  { value: "quantity", label: "Quantity", required: true },
  { value: "price", label: "Price", required: true },
  { value: "image", label: "Image URL" },
  { value: "currency", label: "Currency" },
];

export const MAPPABLE_PRODUCT_FIELDS = PRODUCT_IMPORT_FIELDS.filter(
  (field) => field.value !== "skip" && field.value !== "currency",
);

export const PRODUCT_CURRENCIES = ["INR", "USD", "EUR", "KWD"] as const;
export type ProductCurrency = (typeof PRODUCT_CURRENCIES)[number];

/** Product field → spreadsheet column index (reverse mapping). */
export type ProductFieldMapping = Partial<Record<MappableProductField, number>>;

const FIELD_ALIASES: Record<MappableProductField, string[]> = {
  name: ["product name", "name", "product_name", "product"],
  brand: ["brand"],
  description: ["description", "desc"],
  gender: ["gender"],
  product_type: ["product type", "product_type", "type"],
  category: ["category"],
  sub_category: ["sub-category", "sub category", "sub_category", "subcategory"],
  quantity: ["quantity", "qty", "size"],
  price: ["price", "price (inr, tentative)", "price inr", "mrp"],
  image: ["image url", "image_url", "image", "url", "cdn"],
};

const IGNORED_HEADERS = new Set(["#", "no", "no."]);

function normalizeHeader(header: string): string {
  return header.trim().toLowerCase().replace(/\s+/g, " ");
}

function headerMatchesField(header: string, field: MappableProductField): boolean {
  return headerMatchesAliases(header, FIELD_ALIASES[field]);
}

export function headerMatchesAliases(header: string, aliases: string[]): boolean {
  const normalized = normalizeHeader(header);
  if (IGNORED_HEADERS.has(normalized)) return false;
  return aliases.some(
    (alias) =>
      normalized === alias ||
      normalized.includes(alias) ||
      alias.includes(normalized),
  );
}

/** Auto-map product fields to spreadsheet column indices. */
export function guessFieldMapping(headers: string[]): ProductFieldMapping {
  const mapping: ProductFieldMapping = {};
  const used = new Set<number>();

  for (const fieldDef of MAPPABLE_PRODUCT_FIELDS) {
    const field = fieldDef.value as MappableProductField;
    for (let index = 0; index < headers.length; index++) {
      if (used.has(index)) continue;
      if (headerMatchesField(headers[index], field)) {
        mapping[field] = index;
        used.add(index);
        break;
      }
    }
  }

  return mapping;
}

export function isFieldMappingComplete(mapping: ProductFieldMapping): boolean {
  return MAPPABLE_PRODUCT_FIELDS.filter((field) => field.required).every(
    (field) => mapping[field.value as MappableProductField] !== undefined,
  );
}

function detectDelimiter(line: string): "\t" | "," {
  const tabs = (line.match(/\t/g) || []).length;
  const commas = (line.match(/,/g) || []).length;
  return tabs >= commas ? "\t" : ",";
}

function parseDelimitedLine(line: string, delimiter: string): string[] {
  if (delimiter === "\t") {
    return line.split("\t").map((cell) => cell.trim());
  }

  const cells: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }
    if (char === "," && !inQuotes) {
      cells.push(current.trim());
      current = "";
      continue;
    }
    current += char;
  }
  cells.push(current.trim());
  return cells;
}

export function parseSpreadsheetText(text: string): {
  headers: string[];
  rows: string[][];
} {
  const lines = text
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .split("\n")
    .map((line) => line.trimEnd())
    .filter((line) => line.length > 0);

  if (lines.length === 0) {
    return { headers: [], rows: [] };
  }

  const delimiter = detectDelimiter(lines[0]);
  const headers = parseDelimitedLine(lines[0], delimiter);
  const rows = lines.slice(1).map((line) => {
    const cells = parseDelimitedLine(line, delimiter);
    while (cells.length < headers.length) cells.push("");
    return cells.slice(0, headers.length);
  });

  return { headers, rows };
}

export type MappedProductRow = {
  name: string;
  brand: string;
  description: string;
  gender: string;
  product_type: string;
  category: string;
  sub_category?: string;
  quantity: string;
  price: string;
  image?: string;
};

export function mapRowsToProducts(
  headers: string[],
  rows: string[][],
  mapping: ProductFieldMapping,
): { products: MappedProductRow[]; errors: string[] } {
  const preview = buildImportPreview(headers, rows, mapping);
  return {
    products: preview.rows
      .filter((row) => row.isValid && row.product)
      .map((row) => row.product!),
    errors: preview.rows
      .filter((row) => !row.isValid)
      .map((row) => `Row ${row.rowNumber}: ${row.errors.join(", ")}`),
  };
}

export type ImportPreviewRow = {
  rowNumber: number;
  product: MappedProductRow | null;
  isValid: boolean;
  errors: string[];
};

export function buildImportPreview(
  headers: string[],
  rows: string[][],
  mapping: ProductFieldMapping,
): { rows: ImportPreviewRow[]; validCount: number; invalidCount: number } {
  const required: MappableProductField[] = [
    "name",
    "brand",
    "description",
    "gender",
    "product_type",
    "category",
    "quantity",
    "price",
  ];

  const previewRows: ImportPreviewRow[] = rows.map((row, rowIndex) => {
    const get = (field: MappableProductField) => {
      const idx = mapping[field];
      if (idx === undefined) return "";
      return (row[idx] ?? "").trim();
    };

    const product: MappedProductRow = {
      name: get("name"),
      brand: get("brand"),
      description: get("description"),
      gender: get("gender"),
      product_type: get("product_type"),
      category: get("category"),
      sub_category: get("sub_category") || undefined,
      quantity: get("quantity"),
      price: get("price"),
      image: get("image") || undefined,
    };

    const missing = required.filter((field) => !get(field));
    const errors =
      missing.length > 0
        ? [`Missing: ${missing.join(", ")}`]
        : [];

    return {
      rowNumber: rowIndex + 2,
      product,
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
