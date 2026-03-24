export interface Disaster {
  id: number;
  type: string;
  location: string;
  severity: 'Low' | 'Medium' | 'High' | 'Critical';
  status: 'Predicted' | 'Active' | 'Resolved';
  lat: number;
  lng: number;
  timestamp: string;
}

export interface Drone {
  id: string;
  status: 'Active' | 'Charging' | 'Maintenance';
  battery: number;
  lat: number;
  lng: number;
}

export interface User {
  id: number;
  email: string;
  name: string;
}

export interface AuthState {
  token: string | null;
  user: User | null;
}
