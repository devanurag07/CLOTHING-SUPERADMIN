// COPIED from clothing-partner/clothing-admin/features/store-console — keep both in sync.
// Superadmin mounts it with base "/admin/platform/clothing-stores/<id>".
export { createStoreApi, apiErrorMessage, type StoreApi } from "./api";
export { StoreConsoleProvider, useStoreConsole, useResource } from "./context";
export { AnalyticsDashboard } from "./components/analytics-dashboard";
export { CatalogueManager } from "./components/catalogue-manager";
export { BulkUpload } from "./components/bulk-upload";
export { CategoryManager } from "./components/category-manager";
export { CustomiseEditor } from "./components/customise-editor";
export * from "./types";
