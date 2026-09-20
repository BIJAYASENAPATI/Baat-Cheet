require("dotenv").config();

const { Sequelize } = require("sequelize");
const fs = require("fs");
const path = require("path");

const useSSL = process.env.DB_SSL === "true";

// Create Sequelize instance
const sequelize = new Sequelize(
  process.env.DB_NAME,
  process.env.DB_USER,
  process.env.DB_PASSWORD,
  {
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT || 3306),
    dialect: process.env.DB_DIALECT || "mysql",

    dialectOptions: useSSL
      ? {
        ssl: {
          minVersion: "TLSv1.2",
          rejectUnauthorized: true,
        },
      }
      : {},

    logging: false,
  }
);

// Create DB object container
const db = {};

// Load models
const modelsDir = path.join(__dirname, "../model");

fs.readdirSync(modelsDir)
  .filter((file) => file.endsWith(".js"))
  .forEach((file) => {
    const model = require(path.join(modelsDir, file))(
      sequelize,
      Sequelize.DataTypes
    );

    db[model.name] = model;
  });

// Set up model associations
Object.keys(db).forEach((modelName) => {
  if (db[modelName].associate) {
    db[modelName].associate(db);
  }
});

// Test DB connection and synchronize models
sequelize
  .authenticate()
  .then(async () => {
    console.log("✅ Database connected");

    try {
      const queryInterface = sequelize.getQueryInterface();

      const tableDesc = await queryInterface
        .describeTable("messages")
        .catch(() => null);

      if (tableDesc) {
        if (!tableDesc.location_latitude) {
          await sequelize
            .query( "ALTER TABLE `messages` ADD COLUMN `location_latitude` DECIMAL(10, 7) NULL;" )
            .catch((e) => console.log("Note on adding location_latitude:", e.message) );
        }

        if (!tableDesc.location_longitude) {
          await sequelize
            .query( "ALTER TABLE `messages` ADD COLUMN `location_longitude` DECIMAL(10, 7) NULL;" )
            .catch((e) => console.log("Note on adding location_longitude:", e.message) );
        }

        if (!tableDesc.location_address) {
          await sequelize
            .query( "ALTER TABLE `messages` ADD COLUMN `location_address` VARCHAR(255) NULL;" )
            .catch((e) => console.log("Note on adding location_address:", e.message) );
        }

        if (!tableDesc.location_label) {
          await sequelize
            .query( "ALTER TABLE `messages` ADD COLUMN `location_label` VARCHAR(255) NULL;" )
            .catch((e) => console.log("Note on adding location_label:", e.message) );
        }

        if (!tableDesc.location_accuracy) {
          await sequelize
            .query( "ALTER TABLE `messages` ADD COLUMN `location_accuracy` FLOAT NULL;" )
            .catch((e) => console.log("Note on adding location_accuracy:", e.message) );
        }

        await sequelize
          .query(`
            ALTER TABLE \`messages\`
            MODIFY COLUMN \`type\`
            ENUM(
              'TEXT',
              'IMAGE',
              'VIDEO',
              'AUDIO',
              'DOCUMENT',
              'LOCATION',
              'LIVE_LOCATION',
              'CALL',
              'SYSTEM',
              'POLL'
            ) NOT NULL DEFAULT 'TEXT';
          `)
          .catch((e) => console.log("Note on modifying type enum:", e.message) );
      }

      const participantTableDesc = await queryInterface
        .describeTable("chat_participants")
        .catch(() => null);

      if (participantTableDesc && !participantTableDesc.cleared_through_message_id) {
        await sequelize
          .query("ALTER TABLE `chat_participants` ADD COLUMN `cleared_through_message_id` INT NULL DEFAULT NULL;")
          .catch((e) => console.log("Note on adding cleared_through_message_id:", e.message));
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
    console.error("❌ Unable to connect to DB:", err);
  });

db.sequelize = sequelize;
db.Sequelize = Sequelize;

module.exports = db;