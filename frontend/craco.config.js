
const path = require("path");

const isProduction = process.env.NODE_ENV === "production";

module.exports = {
  eslint: {
    configure: {
      extends: ["plugin:react-hooks/recommended"],
      rules: {
        "react-hooks/rules-of-hooks": "error",
        "react-hooks/exhaustive-deps": "warn",
      },
    },
  },

  webpack: {
    alias: {
      "@": path.resolve(__dirname, "src"),
    },

    configure: (webpackConfig) => {
      webpackConfig.watchOptions = {
        ...webpackConfig.watchOptions,
        ignored: [
          "**/node_modules/**",
          "**/.git/**",
          "**/build/**",
          "**/dist/**",
          "**/coverage/**",
          "**/public/**",
        ],
      };

      return webpackConfig;
    },
  },

  devServer: (devServerConfig) => {
    const {
      https,
      onAfterSetupMiddleware,
      onBeforeSetupMiddleware,
      onListening,
      setupMiddlewares,
      ...compatibleConfig
    } = devServerConfig;

    compatibleConfig.server =
      typeof https === "object"
        ? { type: "https", options: https }
        : https
          ? "https"
          : "http";

    compatibleConfig.headers = {
      ...compatibleConfig.headers,
      "Cross-Origin-Resource-Policy": "same-origin",
    };

    compatibleConfig.setupMiddlewares = (middlewares, devServer) => {
      if (onBeforeSetupMiddleware) {
        onBeforeSetupMiddleware(devServer);
      }

      if (setupMiddlewares) {
        middlewares = setupMiddlewares(middlewares, devServer);
      }

      if (onAfterSetupMiddleware) {
        onAfterSetupMiddleware(devServer);
      }

      return middlewares;
    };

    compatibleConfig.onListening = (devServer) => {
      devServer.close ??= (callback) => devServer.stopCallback(callback);

      if (onListening) {
        onListening(devServer);
      }
    };

    return compatibleConfig;
  },
};
