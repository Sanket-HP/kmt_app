module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'jsdom',
  testMatch: ['**/__tests__/**/*.test.tsx', '**/__tests__/**/*.test.ts'],
  moduleNameMapper: {
    '\\.(css|less|gif|jpg|jpeg|png|svg|woff|woff2|eot|ttf)$': '<rootDir>/src/__mocks__/fileMock.js'
  },
  verbose: true
};
