// Intentionally does not load the imported credential file.
if (
  !process.env.DALLAS_DATABASE_PATH ||
  process.env.DALLAS_DATA_MODE !== "fixtures"
)
  throw new Error("An isolated fixture path is required.");
process.env.DALLAS_LOCAL = "1";
const { setupDatabase } = await import("../../backend/src/db/setup");
setupDatabase();
const { app } = await import("../../backend/src/app");
const server = app.listen(4199, "127.0.0.1", () =>
  console.log("fixture-ready"),
);
process.on("SIGTERM", () => server.close(() => process.exit()));
