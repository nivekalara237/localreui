/** Address of a version page in the interface. */
export const versionPath = (product: string, version: string) =>
  `/products/${encodeURIComponent(product)}/versions/${encodeURIComponent(version)}`
