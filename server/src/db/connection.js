import pg from "pg";
import "dotenv/config";

const pool = new pg.Pool({
    user: process.env.DB_USER,
    host: process.env.DB_HOST,
    database: process.env.DB_DATABASE,
    password: process.env.DB_PASSWORD,
    port: Number(process.env.DB_PORT),

    ssl: {
        rejectUnauthorized: false
    },

    max: 10,
    min: 0,

    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000,

    keepAlive: true,
    keepAliveInitialDelayMillis: 10000
});

pool.on("connect", () => {
    console.log("New PostgreSQL connection established");
});

pool.on("error", (error) => {
    console.error("PostgreSQL pool error:", error);
});

export default pool;