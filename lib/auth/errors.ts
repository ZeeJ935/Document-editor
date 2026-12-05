export class UnauthenticatedError extends Error {
  constructor(message = "You need to sign in") {
    super(message);
    this.name = "UnauthenticatedError";
  }
}
