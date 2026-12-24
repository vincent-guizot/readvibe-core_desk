require("dotenv").config();

function isPlaceholderUrl(value) {
  if (!value || typeof value !== "string") return true;
  const trimmed = value.trim();
  if (!trimmed) return true;
  return /placeholder|your[_-]|changeme|example\.com|<.*>/i.test(trimmed);
}

function buildLocalConfig(dbName) {
  return {
    username: process.env.DB_USER || "postgres",
    password: process.env.DB_PASSWORD || "admin",
    database: dbName,
    host: process.env.DB_HOST || "127.0.0.1",
    port: Number(process.env.DB_PORT) || 1000,
    dialect: "postgres",
    logging: false,
  };
}

function buildNeonConfig(url) {
  return {
    url,
    dialect: "postgres",
    logging: false,
    dialectOptions: {
      ssl: {
        require: true,
        rejectUnauthorized: false,
      },
    },
  };
}

function resolveDbConfig(envName) {
  const isTest = envName === "test";
  const localDbName = isTest
    ? process.env.DB_NAME_TEST || "readvibe_test"
    : process.env.DB_NAME || "readvibe";

  // NODE_ENV=test selalu terisolasi ke PostgreSQL lokal *_test.
  if (isTest) {
    return buildLocalConfig(localDbName);
  }

  const neonUrl = process.env.NEON_DATABASE_URL || process.env.NEON_DIRECT_URL;
  if (!isPlaceholderUrl(neonUrl)) {
    return buildNeonConfig(neonUrl.trim());
  }

  if (!isPlaceholderUrl(process.env.DATABASE_URL)) {
    return {
      url: process.env.DATABASE_URL.trim(),
      dialect: "postgres",
      logging: false,
    };
  }

  return buildLocalConfig(localDbName);
}

module.exports = {
  development: resolveDbConfig("development"),
  test: resolveDbConfig("test"),
  production: resolveDbConfig("production"),
  resolveDbConfig,
  isPlaceholderUrl,
};
