export type UserRole = 'passenger' | 'driver' | 'conductor' | 'admin';

export interface User {
  uid: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  createdAt: number;
  photoURL?: string;
  totpSecret?: string;
  pushToken?: string;
}

export type BusStatus = 'active' | 'inactive' | 'maintenance';

export interface Bus {
  busId: string;
  busNumber: string;
  status: BusStatus;
  currentTripId: string | null;
  lastMaintenance?: number;
}

export interface Route {
  routeId: string;
  routeNumber: string;
  source: string;
  destination: string;
  fare: number;
  stops: string[]; // array of StopIds
  timetable: string[]; // departure times (e.g. ["08:00", "09:30"])
}

export interface Stop {
  stopId: string;
  name: string;
  latitude: number;
  longitude: number;
}

export type TripStatus = 'scheduled' | 'active' | 'paused' | 'ended' | 'breakdown';

export interface Telemetry {
  latitude: number;
  longitude: number;
  speed: number;
  timestamp: number;
}

export interface Trip {
  tripId: string;
  busId: string;
  routeId: string;
  driverId: string;
  status: TripStatus;
  currentLocation: Telemetry;
  passengerCount: number;
  occupancy?: 'low' | 'medium' | 'high';
  createdAt?: number;
  endedAt?: number;
}

export type TicketStatus = 'purchased' | 'scanned' | 'expired';

export interface Ticket {
  ticketId: string;
  passengerId: string;
  routeId: string;
  sourceStop: string;
  destinationStop: string;
  fare: number;
  status: TicketStatus;
  timestamp: number;
  scannedAt: number | null;
  paymentStatus?: 'pending' | 'paid' | 'failed';
  transactionId?: string;
}

export type PassType = 'student' | 'monthly' | 'senior';
export type PassStatus = 'active' | 'expired';

export interface Pass {
  passId: string;
  passengerId: string;
  type: PassType;
  status: PassStatus;
  expiryDate: string;
  createdAt: string;
  paymentStatus?: 'pending' | 'paid' | 'failed';
  transactionId?: string;
}

export type NotificationType = 'delay' | 'route_change' | 'general' | 'emergency';

export interface Notification {
  notificationId: string;
  title: string;
  body: string;
  type: NotificationType;
  routeId: string | null;
  timestamp: number;
}

export interface Feedback {
  feedbackId: string;
  userId: string;
  ratingDriver: number;
  ratingBus: number;
  issue: string;
  feedbackText: string;
  timestamp: number;
}

export type EmergencyStatus = 'pending' | 'resolved';

export interface EmergencyRequest {
  sosId: string;
  userId: string;
  latitude: number;
  longitude: number;
  timestamp: number;
  status: EmergencyStatus;
}
