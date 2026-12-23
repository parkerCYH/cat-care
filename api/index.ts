import app from "../server/app.js";

export const runtime = "nodejs";

export function GET(request: Request) {
  return app.fetch(request);
}

export function POST(request: Request) {
  return app.fetch(request);
}

export function PUT(request: Request) {
  return app.fetch(request);
}

export function PATCH(request: Request) {
  return app.fetch(request);
}

export function DELETE(request: Request) {
  return app.fetch(request);
}

export function OPTIONS(request: Request) {
  return app.fetch(request);
}
