require("dotenv").config();

const { Sequelize } = require("sequelize");

// Import Node utilities
const fs = require("fs");
const path = require("path");

// Create Sequelize instance (DB connection)
const sequelize = new Sequelize(
  process.env.DB_NAME,
  process.env.DB_USER,
  process.env.DB_PASSWORD,
  {
    host: process.env.DB_HOST,
    dialect: process.env.DB_DIALECT || "mysql",
    port: process.env.DB_PORT || 3306,
    logging: false,
  }
);

// Create DB object container
const db = {};

// Dynamically load all models from ../model (one level up, since db.js now lives in /db)
const modelsDir = path.join(__dirname, "../model");

fs.readdirSync(modelsDir)
  .filter((file) => file.endsWith(".js"))
  .forEach((file) => {
    const model = require(path.join(modelsDir, file))(
      sequelize,
      Sequelize.DataTypes
    );
    db[model.name] = model;
    // console.log("Loaded model:", model.name);
  });

// Set up associations if defined on the model
Object.keys(db).forEach((modelName) => {
  if (db[modelName].associate) {
    db[modelName].associate(db);
  }
});

// Test connection, then sync tables.
//
// TEMPORARY: force:true DROPS AND RECREATES every table on each restart.
// This is only here to clear the old `users` schema (id-based PK) so it can
// be rebuilt with the new phone_number-based PK. Once the server has
// restarted successfully ONE time with this setting, change force:true back
// to alter:true below — otherwise you'll wipe your data on every restart.
sequelize
  .authenticate()
  .then(async () => {
    console.log("✅ Database connected");

    // Safe schema migrations to ensure new location columns exist without dropping tables
    try {
      const queryInterface = sequelize.getQueryInterface();
      const tableDesc = await queryInterface.describeTable("messages").catch(() => null);

      if (tableDesc) {
        // Check and add missing location columns
        if (!tableDesc.location_latitude) {
          await sequelize.query(
            "ALTER TABLE `messages` ADD COLUMN `location_latitude` DECIMAL(10, 7) NULL;"
          ).catch((e) => console.log("Note on adding location_latitude:", e.message));
        }
        if (!tableDesc.location_longitude) {
          await sequelize.query(
            "ALTER TABLE `messages` ADD COLUMN `location_longitude` DECIMAL(10, 7) NULL;"
          ).catch((e) => console.log("Note on adding location_longitude:", e.message));
        }
        if (!tableDesc.location_address) {
          await sequelize.query(
            "ALTER TABLE `messages` ADD COLUMN `location_address` VARCHAR(255) NULL;"
          ).catch((e) => console.log("Note on adding location_address:", e.message));
        }
        if (!tableDesc.location_label) {
          await sequelize.query(
            "ALTER TABLE `messages` ADD COLUMN `location_label` VARCHAR(255) NULL;"
          ).catch((e) => console.log("Note on adding location_label:", e.message));
        }
        if (!tableDesc.location_accuracy) {
          await sequelize.query(
            "ALTER TABLE `messages` ADD COLUMN `location_accuracy` FLOAT NULL;"
          ).catch((e) => console.log("Note on adding location_accuracy:", e.message));
        }

        // Update ENUM for type column if needed
        await sequelize.query(
          "ALTER TABLE `messages` MODIFY COLUMN `type` ENUM('TEXT', 'IMAGE', 'VIDEO', 'AUDIO', 'DOCUMENT', 'LOCATION', 'LIVE_LOCATION', 'CALL', 'SYSTEM', 'POLL') NOT NULL DEFAULT 'TEXT';"
        ).catch((e) => console.log("Note on modifying type enum:", e.message));
      }
    } catch (migErr) {
      console.warn("Auto-migration note:", migErr.message);
    }

    return sequelize.sync();
  })
  .then(() => {
    console.log("✅ Models synchronized with DB (tables verified)");
  })
  .catch((err) => {
    console.error("❌ Unable to connect to DB:", err.message);
  });

db.sequelize = sequelize;
db.Sequelize = Sequelize;

module.exports = db;