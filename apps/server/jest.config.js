/** @type {import('jest').Config} */
module.exports = {
  testEnvironment: "node",
  rootDir: ".",
  testMatch: ["**/__tests__/**/*.test.ts"],
  setupFiles: ["<rootDir>/jest.setup.js"],
  transform: {
    "^.+\\.tsx?$": ["ts-jest", {
      tsconfig: {
        target: "ES2022",
        module: "commonjs",
        lib: ["ES2022"],
        strict: true,
        esModuleInterop: true,
        skipLibCheck: true,
        forceConsistentCasingInFileNames: true,
        resolveJsonModule: true,
        paths: {
          "../../../../core/*": ["../../core/*"],
        },
      },
    }],
  },
  moduleNameMapper: {
    "^../../../../core/(.*)$": "<rootDir>/../../core/$1",
  },
  collectCoverageFrom: [
    "src/**/*.ts",
    "../../core/**/*.ts",
    "!**/*.d.ts",
  ],
};
