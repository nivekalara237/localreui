export class NotFoundError extends Error {
  constructor(public resource: string) {
    super(`${resource} not found`)
  }
}

export class RegistryUnavailableError extends Error {
  constructor(
    public endpoint: string,
    public status?: number,
  ) {
    super(status ? `HTTP ${status}` : 'No response')
  }
}
