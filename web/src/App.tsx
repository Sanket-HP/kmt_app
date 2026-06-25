import React, { useState, useEffect } from 'react';
import { 
  signInWithEmailAndPassword, 
  signOut, 
  onAuthStateChanged 
} from 'firebase/auth';
import { 
  collection, 
  doc, 
  onSnapshot, 
  setDoc,
  deleteDoc,
  updateDoc
} from 'firebase/firestore';
import { auth, db } from './services/firebase';
import { apiService } from './services/api';
import { 
  LayoutDashboard, 
  Bus, 
  Route as RouteIcon, 
  CalendarCheck, 
  AlertTriangle, 
  HelpCircle, 
  FileText, 
  LogOut, 
  KeyRound, 
  Plus, 
  Trash2, 
  ShieldAlert, 
  CheckCircle,
  FileDown,
  Wrench,
  Package
} from 'lucide-react';

type Tab = 'dashboard' | 'dispatch' | 'fleet' | 'routes' | 'sos' | 'support' | 'reports';

export default function App() {
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');

  // Sidebar navigation
  const [activeTab, setActiveTab] = useState<Tab>('dashboard');

  // Firestore live state stores
  const [buses, setBuses] = useState<any[]>([]);
  const [routes, setRoutes] = useState<any[]>([]);
  const [trips, setTrips] = useState<any[]>([]);
  const [emergencyRequests, setEmergencyRequests] = useState<any[]>([]);
  const [complaints, setComplaints] = useState<any[]>([]);
  const [lostFound, setLostFound] = useState<any[]>([]);
  const [ticketsCount, setTicketsCount] = useState(0);
  const [passesCount, setPassesCount] = useState(0);

  // Dispatch Form states
  const [selectedBusId, setSelectedBusId] = useState('');
  const [selectedRouteId, setSelectedRouteId] = useState('');
  const [selectedDriverId, setSelectedDriverId] = useState('');
  const [selectedConductorId, setSelectedConductorId] = useState('');
  const [dispatchTime, setDispatchTime] = useState('09:00');
  const [dispatchLoading, setDispatchLoading] = useState(false);
  const [drivers, setDrivers] = useState<any[]>([]);
  const [conductors, setConductors] = useState<any[]>([]);

  // CRUD Form states
  const [newBusNumber, setNewBusNumber] = useState('');
  const [newRouteNum, setNewRouteNum] = useState('');
  const [newRouteSrc, setNewRouteSrc] = useState('');
  const [newRouteDst, setNewRouteDst] = useState('');
  const [newRouteFare, setNewRouteFare] = useState('20');
  
  // Support Form states
  const [complaintNote, setComplaintNote] = useState('');
  const [lfItemName, setLfItemName] = useState('');
  const [lfDesc, setLfDesc] = useState('');
  const [lfLocation, setLfLocation] = useState('');

  // Setup Auth state listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        // Fetch user profile from Firestore /users/{uid} to verify Admin role
        const userRef = doc(db, 'users', firebaseUser.uid);
        onSnapshot(userRef, (docSnap) => {
          const profile = docSnap.data();
          if (profile && profile.role === 'admin') {
            setCurrentUser(profile);
            setLoginError('');
          } else {
            signOut(auth);
            setLoginError('Access Denied. Operations portal is restricted to Administrators.');
            setCurrentUser(null);
          }
          setAuthLoading(false);
        });
      } else {
        setCurrentUser(null);
        setAuthLoading(false);
      }
    });

    return () => unsubscribe();
  }, []);

  // Bind real-time Firestore listeners once admin is verified
  useEffect(() => {
    if (!currentUser) return;

    const unsubs = [
      onSnapshot(collection(db, 'buses'), (snap) => {
        setBuses(snap.docs.map(d => ({ id: d.id, ...d.data() })));
      }),
      onSnapshot(collection(db, 'routes'), (snap) => {
        setRoutes(snap.docs.map(d => ({ id: d.id, ...d.data() })));
      }),
      onSnapshot(collection(db, 'trips'), (snap) => {
        setTrips(snap.docs.map(d => ({ id: d.id, ...d.data() })));
      }),
      onSnapshot(collection(db, 'emergencyRequests'), (snap) => {
        setEmergencyRequests(snap.docs.map(d => ({ id: d.id, ...d.data() })));
      }),
      onSnapshot(collection(db, 'complaints'), (snap) => {
        setComplaints(snap.docs.map(d => ({ id: d.id, ...d.data() })));
      }),
      onSnapshot(collection(db, 'lostfound'), (snap) => {
        setLostFound(snap.docs.map(d => ({ id: d.id, ...d.data() })));
      }),
      onSnapshot(collection(db, 'tickets'), (snap) => {
        setTicketsCount(snap.size);
      }),
      onSnapshot(collection(db, 'passes'), (snap) => {
        setPassesCount(snap.size);
      }),
      onSnapshot(collection(db, 'users'), (snap) => {
        const list = snap.docs.map(d => ({ uid: d.id, ...d.data() }));
        setDrivers(list.filter((u: any) => u.role === 'driver'));
        setConductors(list.filter((u: any) => u.role === 'conductor'));
      })
    ];

    return () => unsubs.forEach(u => u());
  }, [currentUser]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    try {
      await signInWithEmailAndPassword(auth, email, password);
    } catch (err: any) {
      setLoginError(err.message || 'Invalid administrative credentials.');
    }
  };

  const handleLogout = () => {
    signOut(auth);
  };

  // Dispatch Command Trigger
  const handleDispatchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBusId || !selectedRouteId || !selectedDriverId || !selectedConductorId) {
      alert('All dispatch parameters must be configured.');
      return;
    }
    setDispatchLoading(true);
    try {
      const res = await apiService.dispatchTrip({
        busId: selectedBusId,
        routeId: selectedRouteId,
        driverId: selectedDriverId,
        conductorId: selectedConductorId,
        timetableTime: dispatchTime
      });

      if (res.success) {
        alert('Bus dispatch sequence successfully initiated!');
        setSelectedBusId('');
        setSelectedDriverId('');
        setSelectedConductorId('');
      } else {
        alert(res.error || 'Failed to dispatch vehicle.');
      }
    } catch (err: any) {
      alert(err.message || 'Server connection dispatch error.');
    } finally {
      setDispatchLoading(false);
    }
  };

  // CRUD additions
  const handleAddBus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBusNumber.trim()) return;
    const busId = 'bus_' + Math.random().toString(36).substr(2, 9);
    try {
      await setDoc(doc(db, 'buses', busId), {
        busId,
        busNumber: newBusNumber.toUpperCase(),
        status: 'active',
        currentTripId: null
      });
      setNewBusNumber('');
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleAddRoute = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRouteNum.trim() || !newRouteSrc.trim() || !newRouteDst.trim()) return;
    const routeId = 'route_' + Math.random().toString(36).substr(2, 9);
    try {
      await setDoc(doc(db, 'routes', routeId), {
        routeId,
        routeNumber: newRouteNum,
        source: newRouteSrc,
        destination: newRouteDst,
        fare: parseFloat(newRouteFare) || 15,
        stops: ['stop_cbs', 'stop_rankala'], // Seed default stop IDs
        timetable: ['08:00', '12:00', '16:00']
      });
      setNewRouteNum('');
      setNewRouteSrc('');
      setNewRouteDst('');
    } catch (err: any) {
      alert(err.message);
    }
  };

  // Status updates
  const handleUpdateBusStatus = async (busId: string, status: 'active' | 'inactive' | 'maintenance') => {
    try {
      await apiService.updateBusStatus(busId, status);
    } catch (e: any) {
      alert(e.message);
    }
  };

  const handleCancelTrip = async (tripId: string) => {
    if (!confirm('Are you sure you want to suspend this active trip? This will broadcast an alert notification to passengers.')) return;
    try {
      const res = await apiService.cancelTrip(tripId);
      if (res.success) {
        alert('Trip cancelled and notice broadcasted.');
      } else {
        alert(res.error);
      }
    } catch (e: any) {
      alert(e.message);
    }
  };

  // Support
  const handleUpdateComplaintStatus = async (complaintId: string, status: 'investigated' | 'resolved') => {
    try {
      const res = await apiService.updateComplaintStatus(complaintId, status, complaintNote || undefined);
      if (res.success) {
        alert('Complaint status updated.');
        setComplaintNote('');
      } else {
        alert(res.error);
      }
    } catch (e: any) {
      alert(e.message);
    }
  };

  const handleAddLostFound = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lfItemName || !lfDesc || !lfLocation) return;
    try {
      const res = await apiService.registerLostFound({
        itemName: lfItemName,
        description: lfDesc,
        locationFound: lfLocation
      });
      if (res.success) {
        alert('Lost item registered successfully.');
        setLfItemName('');
        setLfDesc('');
        setLfLocation('');
      } else {
        alert(res.error);
      }
    } catch (e: any) {
      alert(e.message);
    }
  };

  // Report downloads
  const handleDownloadReport = async (type: 'revenue' | 'ridership', format: 'csv' | 'excel') => {
    try {
      const url = await apiService.getExportUrl(type, format);
      // Trigger download
      window.open(url, '_blank');
    } catch (e: any) {
      alert(e.message);
    }
  };

  // Loading Splash Screen
  if (authLoading) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', justifyContent: 'center', alignItems: 'center', backgroundColor: '#0F172A' }}>
        <h3 style={{ color: '#F8FAFC', fontSize: '20px', fontFamily: 'Outfit', fontWeight: 600 }}>Loading control systems...</h3>
      </div>
    );
  }

  // Admin Login Screen
  if (!currentUser) {
    return (
      <div style={{ display: 'flex', minHeight: '100vh', justifyContent: 'center', alignItems: 'center', backgroundColor: '#0B0F19', padding: '24px' }}>
        <div style={{ width: '100%', maxWidth: '440px', backgroundColor: '#131A2D', borderRadius: '16px', border: '1.5px solid #334155', padding: '36px', boxShadow: '0 10px 15px rgba(0,0,0,0.5)' }}>
          <div style={{ textAlign: 'center', marginBottom: '28px' }}>
            <h2 style={{ fontFamily: 'Outfit', color: '#EF4444', fontSize: '28px', fontWeight: 900, letterSpacing: '0.5px' }}>KMT CONNECT</h2>
            <p style={{ color: '#94A3B8', fontSize: '13px', marginTop: '6px', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '1px' }}>Operations Control Portal</p>
          </div>

          <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
            <div>
              <label style={{ fontSize: '11px', color: '#94A3B8', fontWeight: 700, textTransform: 'uppercase', display: 'block', marginBottom: '6px' }}>Admin Email Address</label>
              <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                <input
                  type="email"
                  placeholder="admin@kmt.gov.in"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  required
                  style={{ width: '100%', height: '48px', backgroundColor: '#0B0F19', border: '1.5px solid #334155', borderRadius: '8px', color: '#F8FAFC', paddingInline: '16px', fontSize: '14px', outline: 'none' }}
                />
              </div>
            </div>

            <div>
              <label style={{ fontSize: '11px', color: '#94A3B8', fontWeight: 700, textTransform: 'uppercase', display: 'block', marginBottom: '6px' }}>Master Password</label>
              <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                <input
                  type="password"
                  placeholder="••••••••••••"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  required
                  style={{ width: '100%', height: '48px', backgroundColor: '#0B0F19', border: '1.5px solid #334155', borderRadius: '8px', color: '#F8FAFC', paddingInline: '16px', fontSize: '14px', outline: 'none' }}
                />
              </div>
            </div>

            {loginError ? (
              <div style={{ backgroundColor: 'rgba(239, 68, 68, 0.15)', border: '1px solid #EF4444', padding: '12px', borderRadius: '8px', color: '#EF4444', fontSize: '12px', fontWeight: 600 }}>
                {loginError}
              </div>
            ) : null}

            <button type="submit" className="btn btn-danger" style={{ height: '48px', marginTop: '8px' }}>
              <KeyRound size={16} />
              Authorize Session
            </button>
          </form>
        </div>
      </div>
    );
  }

  // Active Admin Portal Layout
  const pendingSosAlerts = emergencyRequests.filter(s => s.status === 'pending');
  
  return (
    <div style={{ display: 'flex', height: '100vh', overflow: 'hidden', backgroundColor: '#0F172A' }}>
      
      {/* Sidebar Navigation */}
      <div style={{ width: '280px', backgroundColor: '#0F172A', borderRight: '1.5px solid #334155', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: '24px' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '28px' }}>
          {/* Logo */}
          <div>
            <h2 style={{ fontFamily: 'Outfit', color: '#EF4444', fontSize: '22px', fontWeight: 900, letterSpacing: '0.5px' }}>KMT CONTROL</h2>
            <p style={{ color: '#94A3B8', fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', marginTop: '2px' }}>Operations Control Room</p>
          </div>

          {/* Nav Items */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {(
              [
                { id: 'dashboard', label: 'Control Room', icon: <LayoutDashboard size={18} /> },
                { id: 'dispatch', label: 'Driver Dispatch', icon: <CalendarCheck size={18} /> },
                { id: 'fleet', label: 'Fleet Registry', icon: <Bus size={18} /> },
                { id: 'routes', label: 'Transit Routes', icon: <RouteIcon size={18} /> },
                { id: 'sos', label: 'SOS Monitoring', icon: <AlertTriangle size={18} />, count: pendingSosAlerts.length, danger: true },
                { id: 'support', label: 'Support & Tickets', icon: <HelpCircle size={18} /> },
                { id: 'reports', label: 'Reports Console', icon: <FileText size={18} /> }
              ] as Array<{ id: Tab; label: string; icon: React.ReactNode; count?: number; danger?: boolean }>
            ).map(item => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    width: '100%',
                    height: '46px',
                    paddingInline: '16px',
                    borderRadius: '8px',
                    backgroundColor: isActive ? 'rgba(239, 68, 68, 0.1)' : 'transparent',
                    border: 'none',
                    color: isActive ? '#EF4444' : '#94A3B8',
                    cursor: 'pointer',
                    fontSize: '14px',
                    fontWeight: isActive ? 700 : 500,
                    transition: 'all 0.15s ease',
                    textAlign: 'left'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    {item.icon}
                    {item.label}
                  </div>
                  {item.count ? (
                    <span style={{
                      backgroundColor: item.danger ? '#EF4444' : '#10B981',
                      color: '#FFFFFF',
                      fontSize: '10px',
                      fontWeight: 800,
                      padding: '2px 8px',
                      borderRadius: '10px'
                    }}>
                      {item.count}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>

        {/* User Card & Logout */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', paddingTop: '16px', borderTop: '1.5px solid #334155' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div style={{ width: '38px', height: '38px', borderRadius: '50%', backgroundColor: '#EF4444', display: 'flex', justifyContent: 'center', alignItems: 'center', fontWeight: 'bold', fontSize: '14px', color: '#FFF' }}>
              AD
            </div>
            <div>
              <p style={{ color: '#F8FAFC', fontSize: '13px', fontWeight: 700 }}>{currentUser.name || 'KMT Admin'}</p>
              <span className="badge badge-red" style={{ fontSize: '8px', padding: '1px 6px', marginTop: '2px' }}>ADMINISTRATOR</span>
            </div>
          </div>
          <button onClick={handleLogout} className="btn btn-outline" style={{ width: '100%', height: '40px', fontSize: '13px' }}>
            <LogOut size={14} />
            End Session
          </button>
        </div>
      </div>

      {/* Main Content Pane */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        
        {/* Header bar */}
        <div style={{ height: '72px', borderBottom: '1.5px solid #334155', display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingInline: '32px' }}>
          <h2 style={{ fontFamily: 'Outfit', color: '#F8FAFC', fontSize: '20px', fontWeight: 700, textTransform: 'capitalize' }}>
            {activeTab.replace('sos', 'SOS monitoring')}
          </h2>

          {pendingSosAlerts.length > 0 ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', backgroundColor: 'rgba(239, 68, 68, 0.15)', border: '1px solid #EF4444', padding: '6px 16px', borderRadius: '8px', color: '#EF4444', fontSize: '12px', fontWeight: 800 }}>
              <ShieldAlert size={16} />
              CRITICAL WARNING: {pendingSosAlerts.length} SOS DISPATCH ALERTS ACTIVE
            </div>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#10B981', fontSize: '12px', fontWeight: 700 }}>
              <CheckCircle size={16} />
              All transit networks secure.
            </div>
          )}
        </div>

        {/* Scrollable tab dashboard contents */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '32px' }}>
          
          {/* TAB 1: DASHBOARD CONTROL ROOM */}
          {activeTab === 'dashboard' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '28px' }}>
              {/* Counters */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '20px' }}>
                <div className="glass-panel" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <span style={{ fontSize: '11px', color: '#94A3B8', fontWeight: 700, textTransform: 'uppercase' }}>Active Fleet size</span>
                  <h2 style={{ fontSize: '32px', color: '#F8FAFC', fontFamily: 'Outfit' }}>
                    {buses.filter(b => b.status === 'active').length} <span style={{ fontSize: '14px', color: '#64748B' }}>/ {buses.length}</span>
                  </h2>
                </div>

                <div className="glass-panel" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <span style={{ fontSize: '11px', color: '#94A3B8', fontWeight: 700, textTransform: 'uppercase' }}>Active Trips</span>
                  <h2 style={{ fontSize: '32px', color: '#10B981', fontFamily: 'Outfit' }}>
                    {trips.filter(t => t.status === 'active').length}
                  </h2>
                </div>

                <div className="glass-panel" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <span style={{ fontSize: '11px', color: '#94A3B8', fontWeight: 700, textTransform: 'uppercase' }}>Ticket & Pass Sales</span>
                  <h2 style={{ fontSize: '32px', color: '#EF4444', fontFamily: 'Outfit' }}>
                    {ticketsCount + passesCount}
                  </h2>
                </div>
              </div>

              {/* Live telemetry tracking */}
              <div className="glass-panel" style={{ padding: '24px' }}>
                <h3 style={{ fontSize: '16px', color: '#F8FAFC', marginBottom: '16px' }}>Active Transit Live Feeds</h3>
                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13px' }}>
                    <thead>
                      <tr style={{ borderBottom: '1.5px solid #334155', color: '#94A3B8' }}>
                        <th style={{ paddingBottom: '12px' }}>Trip ID</th>
                        <th style={{ paddingBottom: '12px' }}>Bus / Route</th>
                        <th style={{ paddingBottom: '12px' }}>Status</th>
                        <th style={{ paddingBottom: '12px' }}>Speed</th>
                        <th style={{ paddingBottom: '12px' }}>Location Coordinates</th>
                        <th style={{ paddingBottom: '12px' }}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {trips.filter(t => t.status === 'active' || t.status === 'scheduled' || t.status === 'breakdown').map((trip) => {
                        const bus = buses.find(b => b.busId === trip.busId);
                        const route = routes.find(r => r.routeId === trip.routeId);
                        return (
                          <tr key={trip.tripId} style={{ borderBottom: '1px solid #1E293B', color: '#F8FAFC' }}>
                            <td style={{ padding: '14px 0' }}>{trip.tripId}</td>
                            <td>
                              <strong>{bus?.busNumber || 'N/A'}</strong> 
                              <span style={{ color: '#94A3B8', marginLeft: '6px' }}>Route {route?.routeNumber || 'N/A'}</span>
                            </td>
                            <td>
                              <span className={`badge ${trip.status === 'breakdown' ? 'badge-red' : trip.status === 'active' ? 'badge-green' : 'badge-gold'}`}>
                                {trip.status}
                              </span>
                            </td>
                            <td>{trip.currentLocation?.speed || 0} km/h</td>
                            <td style={{ fontFamily: 'monospace', color: '#94A3B8' }}>
                              {trip.currentLocation?.latitude.toFixed(4)}, {trip.currentLocation?.longitude.toFixed(4)}
                            </td>
                            <td>
                              <button onClick={() => handleCancelTrip(trip.tripId)} className="btn btn-outline" style={{ padding: '4px 10px', fontSize: '11px', height: '28px', borderColor: '#EF4444', color: '#EF4444' }}>
                                Terminate
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                      {trips.length === 0 && (
                        <tr>
                          <td colSpan={6} style={{ textAlign: 'center', padding: '24px', color: '#64748B' }}>No active or scheduled trips tracked on the server.</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: DRIVER DISPATCH SYSTEM */}
          {activeTab === 'dispatch' && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '32px' }}>
              <div className="glass-panel">
                <h3 style={{ fontSize: '16px', color: '#F8FAFC', marginBottom: '20px' }}>Dispatch Control Console</h3>
                <form onSubmit={handleDispatchSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                  <div>
                    <label style={{ fontSize: '11px', color: '#94A3B8', fontWeight: 700, textTransform: 'uppercase', display: 'block', marginBottom: '6px' }}>Select Fleet Bus</label>
                    <select value={selectedBusId} onChange={e => setSelectedBusId(e.target.value)} required style={{ width: '100%', height: '44px', backgroundColor: '#0B0F19', border: '1.5px solid #334155', borderRadius: '8px', color: '#F8FAFC', paddingInline: '12px', fontSize: '14px', outline: 'none' }}>
                      <option value="">-- Choose available bus --</option>
                      {buses.filter(b => b.status === 'active' && !b.currentTripId).map(b => (
                        <option key={b.busId} value={b.busId}>{b.busNumber}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label style={{ fontSize: '11px', color: '#94A3B8', fontWeight: 700, textTransform: 'uppercase', display: 'block', marginBottom: '6px' }}>Select Route</label>
                    <select value={selectedRouteId} onChange={e => setSelectedRouteId(e.target.value)} required style={{ width: '100%', height: '44px', backgroundColor: '#0B0F19', border: '1.5px solid #334155', borderRadius: '8px', color: '#F8FAFC', paddingInline: '12px', fontSize: '14px', outline: 'none' }}>
                      <option value="">-- Choose route --</option>
                      {routes.map(r => (
                        <option key={r.routeId} value={r.routeId}>Route {r.routeNumber} ({r.source} - {r.destination})</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label style={{ fontSize: '11px', color: '#94A3B8', fontWeight: 700, textTransform: 'uppercase', display: 'block', marginBottom: '6px' }}>Assign Driver</label>
                    <select value={selectedDriverId} onChange={e => setSelectedDriverId(e.target.value)} required style={{ width: '100%', height: '44px', backgroundColor: '#0B0F19', border: '1.5px solid #334155', borderRadius: '8px', color: '#F8FAFC', paddingInline: '12px', fontSize: '14px', outline: 'none' }}>
                      <option value="">-- Choose driver --</option>
                      {drivers.map(d => (
                        <option key={d.uid} value={d.uid}>{d.name} ({d.phone})</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label style={{ fontSize: '11px', color: '#94A3B8', fontWeight: 700, textTransform: 'uppercase', display: 'block', marginBottom: '6px' }}>Assign Conductor</label>
                    <select value={selectedConductorId} onChange={e => setSelectedConductorId(e.target.value)} required style={{ width: '100%', height: '44px', backgroundColor: '#0B0F19', border: '1.5px solid #334155', borderRadius: '8px', color: '#F8FAFC', paddingInline: '12px', fontSize: '14px', outline: 'none' }}>
                      <option value="">-- Choose conductor --</option>
                      {conductors.map(c => (
                        <option key={c.uid} value={c.uid}>{c.name} ({c.phone})</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label style={{ fontSize: '11px', color: '#94A3B8', fontWeight: 700, textTransform: 'uppercase', display: 'block', marginBottom: '6px' }}>Departure Time</label>
                    <input
                      type="text"
                      placeholder="e.g. 09:30"
                      value={dispatchTime}
                      onChange={e => setDispatchTime(e.target.value)}
                      required
                      style={{ width: '100%', height: '44px', backgroundColor: '#0B0F19', border: '1.5px solid #334155', borderRadius: '8px', color: '#F8FAFC', paddingInline: '12px', fontSize: '14px', outline: 'none' }}
                    />
                  </div>

                  <button type="submit" disabled={dispatchLoading} className="btn btn-primary" style={{ height: '44px' }}>
                    <CalendarCheck size={16} />
                    {dispatchLoading ? 'Processing Dispatch...' : 'Trigger Operations Dispatch'}
                  </button>
                </form>
              </div>

              {/* Status details */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                <div className="glass-panel">
                  <h3 style={{ fontSize: '14px', color: '#F8FAFC', marginBottom: '12px' }}>Operational Notice Broadcast</h3>
                  <p style={{ color: '#94A3B8', fontSize: '12px', lineHeight: 1.5 }}>
                    Dispatchers can instantly deploy schedules which synchronize with the passenger, driver, and conductor mobile clients. Always verify crew readiness before dispatch.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: FLEET REGISTRY */}
          {activeTab === 'fleet' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '28px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '32px', alignItems: 'flex-start' }}>
                {/* List */}
                <div className="glass-panel">
                  <h3 style={{ fontSize: '16px', color: '#F8FAFC', marginBottom: '16px' }}>Fleet Bus Registry</h3>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                    <thead>
                      <tr style={{ borderBottom: '1.5px solid #334155', color: '#94A3B8', textAlign: 'left' }}>
                        <th style={{ paddingBottom: '10px' }}>Bus Number</th>
                        <th>Status</th>
                        <th>Current Trip ID</th>
                        <th>Change Status</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {buses.map(bus => (
                        <tr key={bus.busId} style={{ borderBottom: '1px solid #1E293B', color: '#F8FAFC' }}>
                          <td style={{ padding: '14px 0', fontWeight: 'bold' }}>{bus.busNumber}</td>
                          <td>
                            <span className={`badge ${bus.status === 'active' ? 'badge-green' : bus.status === 'maintenance' ? 'badge-red' : 'badge-gold'}`}>
                              {bus.status}
                            </span>
                          </td>
                          <td style={{ fontFamily: 'monospace', color: '#94A3B8' }}>{bus.currentTripId || 'None'}</td>
                          <td>
                            <div style={{ display: 'flex', gap: '6px' }}>
                              <button onClick={() => handleUpdateBusStatus(bus.busId, 'active')} className="btn btn-outline" style={{ fontSize: '10px', padding: '2px 8px', height: '24px' }}>Active</button>
                              <button onClick={() => handleUpdateBusStatus(bus.busId, 'maintenance')} className="btn btn-outline" style={{ fontSize: '10px', padding: '2px 8px', height: '24px', color: '#EF4444', borderColor: '#EF4444' }}>
                                <Wrench size={10} />
                                Repair
                              </button>
                            </div>
                          </td>
                          <td>
                            <button onClick={async () => {
                              if (confirm('Delete bus from registry?')) {
                                await deleteDoc(doc(db, 'buses', bus.busId));
                              }
                            }} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#EF4444' }}>
                              <Trash2 size={16} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Add Form */}
                <div className="glass-panel">
                  <h3 style={{ fontSize: '16px', color: '#F8FAFC', marginBottom: '16px' }}>Register New Bus</h3>
                  <form onSubmit={handleAddBus} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    <div>
                      <label style={{ fontSize: '11px', color: '#94A3B8', fontWeight: 700, textTransform: 'uppercase', display: 'block', marginBottom: '6px' }}>Bus Number plate</label>
                      <input
                        type="text"
                        placeholder="MH-09-XX-1234"
                        value={newBusNumber}
                        onChange={e => setNewBusNumber(e.target.value)}
                        required
                        style={{ width: '100%', height: '44px', backgroundColor: '#0B0F19', border: '1.5px solid #334155', borderRadius: '8px', color: '#F8FAFC', paddingInline: '12px', fontSize: '14px', outline: 'none' }}
                      />
                    </div>
                    <button type="submit" className="btn btn-primary" style={{ height: '44px' }}>
                      <Plus size={16} />
                      Register Vehicle
                    </button>
                  </form>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: TRANSIT ROUTES */}
          {activeTab === 'routes' && (
            <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '32px', alignItems: 'flex-start' }}>
              <div className="glass-panel">
                <h3 style={{ fontSize: '16px', color: '#F8FAFC', marginBottom: '16px' }}>Transit Routes</h3>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                  <thead>
                    <tr style={{ borderBottom: '1.5px solid #334155', color: '#94A3B8', textAlign: 'left' }}>
                      <th style={{ paddingBottom: '10px' }}>Route</th>
                      <th>Source</th>
                      <th>Destination</th>
                      <th>Base Fare (₹)</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {routes.map(r => (
                      <tr key={r.routeId} style={{ borderBottom: '1px solid #1E293B', color: '#F8FAFC' }}>
                        <td style={{ padding: '14px 0', fontWeight: 'bold' }}>Bus {r.routeNumber}</td>
                        <td>{r.source}</td>
                        <td>{r.destination}</td>
                        <td>₹{r.fare}</td>
                        <td>
                          <button onClick={async () => {
                            if (confirm('Delete route?')) {
                              await deleteDoc(doc(db, 'routes', r.routeId));
                            }
                          }} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#EF4444' }}>
                            <Trash2 size={16} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="glass-panel">
                <h3 style={{ fontSize: '16px', color: '#F8FAFC', marginBottom: '16px' }}>Create Route</h3>
                <form onSubmit={handleAddRoute} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                  <div>
                    <label style={{ fontSize: '11px', color: '#94A3B8', fontWeight: 700, textTransform: 'uppercase', display: 'block', marginBottom: '6px' }}>Route Number</label>
                    <input
                      type="text"
                      placeholder="e.g. 10A"
                      value={newRouteNum}
                      onChange={e => setNewRouteNum(e.target.value)}
                      required
                      style={{ width: '100%', height: '44px', backgroundColor: '#0B0F19', border: '1.5px solid #334155', borderRadius: '8px', color: '#F8FAFC', paddingInline: '12px', fontSize: '14px', outline: 'none' }}
                    />
                  </div>

                  <div>
                    <label style={{ fontSize: '11px', color: '#94A3B8', fontWeight: 700, textTransform: 'uppercase', display: 'block', marginBottom: '6px' }}>Source Terminal</label>
                    <input
                      type="text"
                      placeholder="e.g. CBS"
                      value={newRouteSrc}
                      onChange={e => setNewRouteSrc(e.target.value)}
                      required
                      style={{ width: '100%', height: '44px', backgroundColor: '#0B0F19', border: '1.5px solid #334155', borderRadius: '8px', color: '#F8FAFC', paddingInline: '12px', fontSize: '14px', outline: 'none' }}
                    />
                  </div>

                  <div>
                    <label style={{ fontSize: '11px', color: '#94A3B8', fontWeight: 700, textTransform: 'uppercase', display: 'block', marginBottom: '6px' }}>Destination Terminal</label>
                    <input
                      type="text"
                      placeholder="e.g. Rankala"
                      value={newRouteDst}
                      onChange={e => setNewRouteDst(e.target.value)}
                      required
                      style={{ width: '100%', height: '44px', backgroundColor: '#0B0F19', border: '1.5px solid #334155', borderRadius: '8px', color: '#F8FAFC', paddingInline: '12px', fontSize: '14px', outline: 'none' }}
                    />
                  </div>

                  <div>
                    <label style={{ fontSize: '11px', color: '#94A3B8', fontWeight: 700, textTransform: 'uppercase', display: 'block', marginBottom: '6px' }}>Base Fare (₹)</label>
                    <input
                      type="number"
                      value={newRouteFare}
                      onChange={e => setNewRouteFare(e.target.value)}
                      required
                      style={{ width: '100%', height: '44px', backgroundColor: '#0B0F19', border: '1.5px solid #334155', borderRadius: '8px', color: '#F8FAFC', paddingInline: '12px', fontSize: '14px', outline: 'none' }}
                    />
                  </div>

                  <button type="submit" className="btn btn-primary" style={{ height: '44px' }}>
                    <Plus size={16} />
                    Add Route
                  </button>
                </form>
              </div>
            </div>
          )}

          {/* TAB 5: SOS DISPATCH MONITOR */}
          {activeTab === 'sos' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '28px' }}>
              <div className="glass-panel" style={{ border: pendingSosAlerts.length > 0 ? '1.5px solid #EF4444' : '1.5px solid #334155' }}>
                <h3 style={{ fontSize: '16px', color: '#F8FAFC', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <AlertTriangle color={pendingSosAlerts.length > 0 ? '#EF4444' : '#94A3B8'} />
                  Active Distress Signals
                </h3>

                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                    <thead>
                      <tr style={{ borderBottom: '1.5px solid #334155', color: '#94A3B8', textAlign: 'left' }}>
                        <th style={{ paddingBottom: '10px' }}>SOS ID</th>
                        <th>User Ref</th>
                        <th>Timestamp</th>
                        <th>Coordinates</th>
                        <th>Status</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {emergencyRequests.map(sos => (
                        <tr key={sos.sosId} style={{ borderBottom: '1px solid #1E293B', color: '#F8FAFC', backgroundColor: sos.status === 'pending' ? 'rgba(239, 68, 68, 0.05)' : 'transparent' }}>
                          <td style={{ padding: '14px 0', fontWeight: 'bold' }}>{sos.sosId}</td>
                          <td>{sos.userId}</td>
                          <td>{new Date(sos.timestamp).toLocaleString()}</td>
                          <td style={{ fontFamily: 'monospace', color: '#94A3B8' }}>{sos.latitude.toFixed(5)}, {sos.longitude.toFixed(5)}</td>
                          <td>
                            <span className={`badge ${sos.status === 'pending' ? 'badge-red' : 'badge-green'}`}>
                              {sos.status}
                            </span>
                          </td>
                          <td>
                            {sos.status === 'pending' && (
                              <button onClick={async () => {
                                try {
                                  await updateDoc(doc(db, 'emergencyRequests', sos.sosId), { status: 'resolved' });
                                  alert('SOS request marked as resolved.');
                                } catch (e: any) {
                                  alert(e.message);
                                }
                              }} className="btn btn-primary" style={{ padding: '4px 10px', fontSize: '11px', height: '28px' }}>
                                Resolve
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                      {emergencyRequests.length === 0 && (
                        <tr>
                          <td colSpan={6} style={{ textAlign: 'center', padding: '24px', color: '#64748B' }}>No emergency distress signals reported.</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 6: SUPPORT & TICKETS (COMPLAINTS AND LOST & FOUND) */}
          {activeTab === 'support' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '32px' }}>
              {/* Complaints */}
              <div className="glass-panel">
                <h3 style={{ fontSize: '16px', color: '#F8FAFC', marginBottom: '16px' }}>Complaints & Feedback Tickets</h3>
                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                    <thead>
                      <tr style={{ borderBottom: '1.5px solid #334155', color: '#94A3B8', textAlign: 'left' }}>
                        <th style={{ paddingBottom: '10px' }}>ID</th>
                        <th>User</th>
                        <th>Category</th>
                        <th>Subject</th>
                        <th>Description</th>
                        <th>Status</th>
                        <th>Change Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {complaints.map(comp => (
                        <tr key={comp.complaintId} style={{ borderBottom: '1px solid #1E293B', color: '#F8FAFC' }}>
                          <td style={{ padding: '14px 0' }}>{comp.complaintId}</td>
                          <td>{comp.userName || 'Guest'}</td>
                          <td><span className="badge badge-gold">{comp.category}</span></td>
                          <td><strong>{comp.subject}</strong></td>
                          <td style={{ color: '#94A3B8', maxWidth: '240px' }}>{comp.description}</td>
                          <td>
                            <span className={`badge ${comp.status === 'resolved' ? 'badge-green' : comp.status === 'investigated' ? 'badge-gold' : 'badge-red'}`}>
                              {comp.status}
                            </span>
                          </td>
                          <td>
                            <div style={{ display: 'flex', gap: '6px' }}>
                              <button onClick={() => handleUpdateComplaintStatus(comp.complaintId, 'investigated')} className="btn btn-outline" style={{ fontSize: '10px', padding: '2px 6px', height: '24px' }}>Investigate</button>
                              <button onClick={() => handleUpdateComplaintStatus(comp.complaintId, 'resolved')} className="btn btn-primary" style={{ fontSize: '10px', padding: '2px 6px', height: '24px' }}>Resolve</button>
                            </div>
                          </td>
                        </tr>
                      ))}
                      {complaints.length === 0 && (
                        <tr>
                          <td colSpan={7} style={{ textAlign: 'center', padding: '24px', color: '#64748B' }}>No complaint tickets registered.</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Lost and found */}
              <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '32px' }}>
                <div className="glass-panel">
                  <h3 style={{ fontSize: '16px', color: '#F8FAFC', marginBottom: '16px' }}>Lost & Found Registry</h3>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                    <thead>
                      <tr style={{ borderBottom: '1.5px solid #334155', color: '#94A3B8', textAlign: 'left' }}>
                        <th style={{ paddingBottom: '10px' }}>Item</th>
                        <th>Found Location</th>
                        <th>Status</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {lostFound.map(item => (
                        <tr key={item.itemId} style={{ borderBottom: '1px solid #1E293B', color: '#F8FAFC' }}>
                          <td style={{ padding: '12px 0' }}>
                            <strong>{item.itemName}</strong><br />
                            <small style={{ color: '#94A3B8' }}>{item.description}</small>
                          </td>
                          <td>{item.locationFound}</td>
                          <td>
                            <span className={`badge ${item.status === 'claimed' ? 'badge-green' : 'badge-gold'}`}>
                              {item.status}
                            </span>
                          </td>
                          <td>
                            {item.status === 'unclaimed' && (
                              <button onClick={async () => {
                                try {
                                  await updateDoc(doc(db, 'lostfound', item.itemId), { status: 'claimed' });
                                  alert('Item claimed successfully!');
                                } catch (e: any) {
                                  alert(e.message);
                                }
                              }} className="btn btn-outline" style={{ padding: '2px 8px', fontSize: '11px', height: '24px' }}>
                                Mark Claimed
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="glass-panel">
                  <h3 style={{ fontSize: '16px', color: '#F8FAFC', marginBottom: '16px' }}>Register Found Item</h3>
                  <form onSubmit={handleAddLostFound} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    <div>
                      <label style={{ fontSize: '11px', color: '#94A3B8', fontWeight: 700, textTransform: 'uppercase', display: 'block', marginBottom: '6px' }}>Item Name</label>
                      <input
                        type="text"
                        placeholder="e.g. Leather Wallet"
                        value={lfItemName}
                        onChange={e => setLfItemName(e.target.value)}
                        required
                        style={{ width: '100%', height: '40px', backgroundColor: '#0B0F19', border: '1.5px solid #334155', borderRadius: '8px', color: '#F8FAFC', paddingInline: '12px', fontSize: '14px', outline: 'none' }}
                      />
                    </div>
                    <div>
                      <label style={{ fontSize: '11px', color: '#94A3B8', fontWeight: 700, textTransform: 'uppercase', display: 'block', marginBottom: '6px' }}>Description</label>
                      <input
                        type="text"
                        placeholder="Black color, contains cash and ID card"
                        value={lfDesc}
                        onChange={e => setLfDesc(e.target.value)}
                        required
                        style={{ width: '100%', height: '40px', backgroundColor: '#0B0F19', border: '1.5px solid #334155', borderRadius: '8px', color: '#F8FAFC', paddingInline: '12px', fontSize: '14px', outline: 'none' }}
                      />
                    </div>
                    <div>
                      <label style={{ fontSize: '11px', color: '#94A3B8', fontWeight: 700, textTransform: 'uppercase', display: 'block', marginBottom: '6px' }}>Location Found</label>
                      <input
                        type="text"
                        placeholder="MH-09 Bus Route 10A seat 12"
                        value={lfLocation}
                        onChange={e => setLfLocation(e.target.value)}
                        required
                        style={{ width: '100%', height: '40px', backgroundColor: '#0B0F19', border: '1.5px solid #334155', borderRadius: '8px', color: '#F8FAFC', paddingInline: '12px', fontSize: '14px', outline: 'none' }}
                      />
                    </div>
                    <button type="submit" className="btn btn-primary" style={{ height: '40px' }}>
                      <Package size={16} />
                      Register Found Item
                    </button>
                  </form>
                </div>
              </div>
            </div>
          )}

          {/* TAB 7: REPORTS CONSOLE */}
          {activeTab === 'reports' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '28px' }}>
              <div className="glass-panel" style={{ maxWidth: '640px' }}>
                <h3 style={{ fontSize: '16px', color: '#F8FAFC', marginBottom: '16px' }}>Advanced Analytics Reports</h3>
                <p style={{ color: '#94A3B8', fontSize: '13px', lineHeight: 1.6, marginBottom: '24px' }}>
                  Generate and download spreadsheets aggregating transport logistics, daily ridership tallies, and passenger segment counts. Files are generated live from production databases.
                </p>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                  <div style={{ borderBottom: '1px solid #334155', paddingBottom: '16px' }}>
                    <h4 style={{ fontSize: '14px', color: '#F8FAFC', marginBottom: '8px' }}>Financial Revenue Statement</h4>
                    <div style={{ display: 'flex', gap: '12px' }}>
                      <button onClick={() => handleDownloadReport('revenue', 'csv')} className="btn btn-outline">
                        <FileDown size={14} />
                        Download CSV
                      </button>
                      <button onClick={() => handleDownloadReport('revenue', 'excel')} className="btn btn-primary">
                        <FileDown size={14} />
                        Export Excel (XLSX)
                      </button>
                    </div>
                  </div>

                  <div>
                    <h4 style={{ fontSize: '14px', color: '#F8FAFC', marginBottom: '8px' }}>Daily Ridership & Utilisation Summary</h4>
                    <div style={{ display: 'flex', gap: '12px' }}>
                      <button onClick={() => handleDownloadReport('ridership', 'csv')} className="btn btn-outline">
                        <FileDown size={14} />
                        Download CSV
                      </button>
                      <button onClick={() => handleDownloadReport('ridership', 'excel')} className="btn btn-primary">
                        <FileDown size={14} />
                        Export Excel (XLSX)
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

        </div>
      </div>

    </div>
  );
}
