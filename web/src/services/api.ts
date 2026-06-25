import { auth } from './firebase';

const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

const getHeaders = async () => {
  const user = auth.currentUser;
  const token = user ? await user.getIdToken() : '';
  return {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${token}`
  };
};

export const apiService = {
  dispatchTrip: async (payload: {
    busId: string;
    routeId: string;
    driverId: string;
    conductorId: string;
    timetableTime?: string;
  }) => {
    const headers = await getHeaders();
    const response = await fetch(`${BASE_URL}/fleet/dispatch`, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload)
    });
    return response.json();
  },

  updateBusStatus: async (busId: string, status: 'active' | 'inactive' | 'maintenance') => {
    const headers = await getHeaders();
    const response = await fetch(`${BASE_URL}/fleet/bus/status`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ busId, status })
    });
    return response.json();
  },

  cancelTrip: async (tripId: string) => {
    const headers = await getHeaders();
    const response = await fetch(`${BASE_URL}/fleet/trip/cancel`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ tripId })
    });
    return response.json();
  },

  getDashboardStats: async () => {
    const headers = await getHeaders();
    const response = await fetch(`${BASE_URL}/analytics/dashboard`, {
      method: 'GET',
      headers
    });
    return response.json();
  },

  updateComplaintStatus: async (complaintId: string, status: string, note?: string) => {
    const headers = await getHeaders();
    const response = await fetch(`${BASE_URL}/support/complaint/status`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ complaintId, status, note })
    });
    return response.json();
  },

  registerLostFound: async (payload: {
    itemName: string;
    description: string;
    locationFound: string;
    status?: string;
  }) => {
    const headers = await getHeaders();
    const response = await fetch(`${BASE_URL}/support/lostfound`, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload)
    });
    return response.json();
  },

  getExportUrl: async (reportType: 'revenue' | 'ridership', format: 'csv' | 'excel'): Promise<string> => {
    const token = auth.currentUser ? await auth.currentUser.getIdToken() : '';
    return `${BASE_URL}/analytics/export?reportType=${reportType}&format=${format}&token=${token}`;
  }
};
