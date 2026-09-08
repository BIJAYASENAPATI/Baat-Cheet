module.exports = (sequelize, DataTypes) => {
  const LiveLocation = sequelize.define(
    "LiveLocation",
    {
      id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },
      message_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      chat_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      user_id: {
        type: DataTypes.STRING,
        allowNull: false,
      },
      latitude: {
        type: DataTypes.DECIMAL(10, 7),
        allowNull: false,
      },
      longitude: {
        type: DataTypes.DECIMAL(10, 7),
        allowNull: false,
      },
      accuracy: {
        type: DataTypes.FLOAT,
        allowNull: true,
      },
      started_at: {
        type: DataTypes.DATE,
        allowNull: false,
        defaultValue: DataTypes.NOW,
      },
      expires_at: {
        type: DataTypes.DATE,
        allowNull: false,
      },
      is_active: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },
    },
    {
      tableName: "live_locations",
      timestamps: true,
      createdAt: "created_at",
      updatedAt: "updated_at",
    }
  );

  LiveLocation.associate = (models) => {
    LiveLocation.belongsTo(models.Chat, { foreignKey: "chat_id", onDelete: "CASCADE" });
    LiveLocation.belongsTo(models.Message, { foreignKey: "message_id", onDelete: "CASCADE" });
    LiveLocation.belongsTo(models.User, { foreignKey: "user_id", targetKey: "phone_number", as: "user" });
  };

  return LiveLocation;
};
