/** 404: the product or version does not exist, or `latest` designates nothing. */
export class NotFoundError extends Error {
  constructor(public resource: string) {
    super(`${resource} not found`)
  }
}

/** 400: invalid request; `message` is the server's, which names the invalid parameters. */
export class BadRequestError extends Error {
  constructor(message: string) {
    super(message)
  }
}

/** No response, or a 5xx answer: the server gives no detail for these. */
export class RegistryUnavailableError extends Error {
  constructor(
    public endpoint: string,
    public status?: number,
  ) {
    super(status ? `HTTP ${status}` : 'No response')
  }
}
