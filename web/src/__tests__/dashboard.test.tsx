import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import App from '../App';

// Mock Firebase client services
jest.mock('../services/firebase', () => ({
  auth: {
    currentUser: null,
    onAuthStateChanged: jest.fn((callback) => {
      // Mock unauthenticated session initially
      callback(null);
      return jest.fn(); // unsubscribe function stub
    }),
    signInWithEmailAndPassword: jest.fn()
  },
  db: {}
}));

jest.mock('../services/api', () => ({
  apiService: {
    dispatchTrip: jest.fn(),
    updateBusStatus: jest.fn(),
    cancelTrip: jest.fn(),
    getDashboardStats: jest.fn().mockResolvedValue({ success: true, stats: {} }),
    getExportUrl: jest.fn().mockResolvedValue('http://mock/export')
  }
}));

describe('Operations Web Portal Authentication Dashboard', () => {
  it('renders KMT Login screen with authorization inputs', () => {
    render(<App />);
    
    // Validate login elements render
    expect(screen.getByText('KMT CONNECT')).toBeInTheDocument();
    expect(screen.getByText(/operations control portal/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText('admin@kmt.gov.in')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('••••••••••••')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Authorize Session/i })).toBeInTheDocument();
  });
});
