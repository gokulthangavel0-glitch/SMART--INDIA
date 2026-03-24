import React, { useState, useEffect } from 'react';
import { GoogleGenAI, Type } from "@google/genai";
import { APIProvider, Map, Marker, Pin, InfoWindow } from '@vis.gl/react-google-maps';
import { 
  Shield, 
  AlertTriangle, 
  Wind, 
  Droplets, 
  Flame, 
  Activity, 
  Navigation, 
  Battery, 
  Radio, 
  Map as MapIcon,
  Bell,
  User as UserIcon,
  LogOut,
  ChevronRight,
  Search,
  Globe,
  X,
  Zap,
  ExternalLink
} from 'lucide-react';
import { io, Socket } from 'socket.io-client';
import { 
  LineChart, 
  Line, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  AreaChart,
  Area
} from 'recharts';
import { Disaster, Drone, User } from '../types';

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

const darkMapStyle = [
  { elementType: "geometry", stylers: [{ color: "#1a1a1a" }] },
  { elementType: "labels.text.stroke", stylers: [{ color: "#1a1a1a" }] },
  { elementType: "labels.text.fill", stylers: [{ color: "#746855" }] },
  {
    featureType: "administrative.locality",
    elementType: "labels.text.fill",
    stylers: [{ color: "#d59563" }],
  },
  {
    featureType: "poi",
    elementType: "labels.text.fill",
    stylers: [{ color: "#d59563" }],
  },
  {
    featureType: "poi.park",
    elementType: "geometry",
    stylers: [{ color: "#263c3f" }],
  },
  {
    featureType: "poi.park",
    elementType: "labels.text.fill",
    stylers: [{ color: "#6b9a76" }],
  },
  {
    featureType: "road",
    elementType: "geometry",
    stylers: [{ color: "#2d2d2d" }],
  },
  {
    featureType: "road",
    elementType: "geometry.stroke",
    stylers: [{ color: "#212a37" }],
  },
  {
    featureType: "road",
    elementType: "labels.text.fill",
    stylers: [{ color: "#9ca5b3" }],
  },
  {
    featureType: "road.highway",
    elementType: "geometry",
    stylers: [{ color: "#3d3d3d" }],
  },
  {
    featureType: "road.highway",
    elementType: "geometry.stroke",
    stylers: [{ color: "#1f2835" }],
  },
  {
    featureType: "road.highway",
    elementType: "labels.text.fill",
    stylers: [{ color: "#f3d19c" }],
  },
  {
    featureType: "transit",
    elementType: "geometry",
    stylers: [{ color: "#2f3948" }],
  },
  {
    featureType: "transit.station",
    elementType: "labels.text.fill",
    stylers: [{ color: "#d59563" }],
  },
  {
    featureType: "water",
    elementType: "geometry",
    stylers: [{ color: "#0a0a0a" }],
  },
  {
    featureType: "water",
    elementType: "labels.text.fill",
    stylers: [{ color: "#515c6d" }],
  },
  {
    featureType: "water",
    elementType: "labels.text.stroke",
    stylers: [{ color: "#0a0a0a" }],
  },
];

export default function Dashboard({ user, onLogout }: { user: User, onLogout: () => void }) {
  const [disasters, setDisasters] = useState<Disaster[]>([]);
  const [drones, setDrones] = useState<Drone[]>([]);
  const [predictionData, setPredictionData] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<'map' | 'prediction' | 'swarm' | 'intelligence' | 'live-map'>('map');
  const [mapDisasters, setMapDisasters] = useState<any[]>([]);
  const [mapGroundingChunks, setMapGroundingChunks] = useState<any[]>([]);
  const [loadingMap, setLoadingMap] = useState(false);
  const [selectedFlashpoint, setSelectedFlashpoint] = useState<any | null>(null);
  const [intelligence, setIntelligence] = useState<any[]>([]);
  const [loadingIntel, setLoadingIntel] = useState(false);
  const [socket, setSocket] = useState<Socket | null>(null);
  const [criticalAlert, setCriticalAlert] = useState<{ type: string, probability: number } | null>(null);
  const [missionLogs, setMissionLogs] = useState<{ id: string, timestamp: string, description: string, type: 'deployment' | 'status' | 'completion' }[]>([]);
  const [missionFilter, setMissionFilter] = useState<'all' | 'deployment' | 'status' | 'completion'>('all');

  useEffect(() => {
    const highRisk = predictionData.find(d => d.risk > 85);
    if (highRisk) {
      setCriticalAlert({ type: 'Seismic Anomaly', probability: highRisk.risk });
    } else {
      setCriticalAlert(null);
    }
  }, [predictionData]);

  const fetchMapDisasters = async (retryCount = 0) => {
    setLoadingMap(true);
    try {
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: "Identify the 5 most critical active natural disasters globally (e.g., earthquakes, floods, wildfires, hurricanes). For each, provide: 'title', 'description', 'severity', 'lat', 'lng', and 'type'.",
        config: {
          tools: [{ googleSearch: {} }],
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                description: { type: Type.STRING },
                severity: { type: Type.STRING },
                lat: { type: Type.NUMBER },
                lng: { type: Type.NUMBER },
                type: { type: Type.STRING }
              },
              required: ["title", "description", "severity", "lat", "lng", "type"]
            }
          }
        },
      });
      
      const data = JSON.parse(response.text || '[]');
      setMapDisasters(data);
      setMapGroundingChunks(response.candidates?.[0]?.groundingMetadata?.groundingChunks || []);
    } catch (error) {
      console.error("Error fetching map disasters:", error);
      if (retryCount < 2) {
        console.log(`Retrying fetchMapDisasters... (${retryCount + 1})`);
        await new Promise(resolve => setTimeout(resolve, 2000));
        return fetchMapDisasters(retryCount + 1);
      }
      // Mock data if grounding fails
      setMapDisasters([
        { title: "California Wildfire", description: "Large-scale wildfire in Northern California.", severity: "Critical", lat: 38.5, lng: -121.5, type: "Wildfire" },
        { title: "Japan Seismic Activity", description: "Series of tremors detected near Honshu.", severity: "High", lat: 35.6, lng: 139.6, type: "Earthquake" }
      ]);
    } finally {
      setLoadingMap(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'live-map') {
      fetchMapDisasters();
      const interval = setInterval(fetchMapDisasters, 600000); // Update every 10 minutes
      return () => clearInterval(interval);
    }
  }, [activeTab]);

  const fetchIntelligence = async (retryCount = 0) => {
    setLoadingIntel(true);
    try {
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: "Provide a list of the 5 most critical recent geopolitical tensions (especially Iran-US, Ukraine, Middle East) and major natural disasters globally. For each, include: 'title', 'description', 'severity' (Critical/High/Medium), 'involvedParties' (array of strings), 'source' (URL), and 'lat', 'lng' (approximate coordinates).",
        config: {
          tools: [{ googleSearch: {} }],
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                description: { type: Type.STRING },
                severity: { type: Type.STRING },
                involvedParties: { type: Type.ARRAY, items: { type: Type.STRING } },
                source: { type: Type.STRING },
                lat: { type: Type.NUMBER },
                lng: { type: Type.NUMBER }
              },
              required: ["title", "description", "severity", "involvedParties", "source", "lat", "lng"]
            }
          }
        },
      });
      
      const data = JSON.parse(response.text || '[]');
      setIntelligence(data);
    } catch (error) {
      console.error("Error fetching intelligence:", error);
      if (retryCount < 2) {
        console.log(`Retrying fetchIntelligence... (${retryCount + 1})`);
        await new Promise(resolve => setTimeout(resolve, 2000));
        return fetchIntelligence(retryCount + 1);
      }
      setIntelligence([
        { title: "Iran-US Maritime Tensions", description: "Increased naval activity reported in the Strait of Hormuz following recent diplomatic friction.", severity: "High", involvedParties: ["USA", "Iran"], source: "https://news.google.com", lat: 26.5, lng: 56.2 },
        { title: "Tropical Cyclone Warning", description: "Category 4 cyclone approaching the Bay of Bengal with 200km/h winds.", severity: "Critical", involvedParties: ["India", "Bangladesh"], source: "https://news.google.com", lat: 18.5, lng: 88.2 }
      ]);
    } finally {
      setLoadingIntel(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'intelligence') {
      fetchIntelligence();
      const interval = setInterval(fetchIntelligence, 300000); // Update every 5 minutes
      return () => clearInterval(interval);
    }
  }, [activeTab]);

  useEffect(() => {
    const newSocket = io();
    setSocket(newSocket);

    newSocket.on('drone_update', (updatedDrones: Drone[]) => {
      setDrones(updatedDrones);
    });

    fetch('/api/disasters')
      .then(res => res.json())
      .then(data => setDisasters(data));

    // Generate mock prediction data
    const generateMockData = () => Array.from({ length: 20 }, (_, i) => ({
      time: `${i}:00`,
      risk: Math.floor(Math.random() * 100),
      seismic: Math.random() * 5,
      precipitation: Math.random() * 50
    }));
    
    setPredictionData(generateMockData());
    
    // Generate mock mission logs
    const mockLogs = [
      { id: '1', timestamp: new Date(Date.now() - 1000 * 60 * 15).toISOString(), description: 'Drone ALPHA-01 deployed to Sector 4-B for thermal scanning.', type: 'deployment' as const },
      { id: '2', timestamp: new Date(Date.now() - 1000 * 60 * 12).toISOString(), description: 'Drone BETA-05 status changed to "Active" after successful takeoff.', type: 'status' as const },
      { id: '3', timestamp: new Date(Date.now() - 1000 * 60 * 8).toISOString(), description: 'Drone GAMMA-03 completed reconnaissance mission in Sector 7-G.', type: 'completion' as const },
      { id: '4', timestamp: new Date(Date.now() - 1000 * 60 * 5).toISOString(), description: 'Drone DELTA-09 returning to base for emergency charging.', type: 'status' as const },
      { id: '5', timestamp: new Date(Date.now() - 1000 * 60 * 2).toISOString(), description: 'Drone EPSILON-12 deployed for flood monitoring in coastal regions.', type: 'deployment' as const },
    ];
    setMissionLogs(mockLogs);

    const interval = setInterval(() => {
      setPredictionData(generateMockData());
    }, 10000); // Update every 10 seconds

    return () => {
      newSocket.disconnect();
      clearInterval(interval);
    };
  }, []);

  return (
    <APIProvider apiKey={(import.meta as any).env.VITE_GOOGLE_MAPS_API_KEY || ''}>
      <div className="flex h-screen overflow-hidden bg-[#0A0A0B] text-white/90 selection:bg-red-500/30">
      {/* Sidebar */}
      <aside className="w-64 border-r border-white/10 flex flex-col bg-black/40 backdrop-blur-xl">
        <div className="p-6 border-b border-white/10">
          <div className="flex items-center gap-2 mb-2">
            <Shield className="w-8 h-8 text-red-600 drop-shadow-[0_0_8px_rgba(220,38,38,0.5)]" />
            <h1 className="text-xl font-bold tracking-tighter uppercase text-white">Smart India</h1>
          </div>
          <p className="text-[10px] font-mono opacity-50 uppercase tracking-widest">Guardian Swarm v2.4</p>
        </div>

        <nav className="flex-1 p-4 space-y-2">
          <button 
            onClick={() => setActiveTab('live-map')}
            className={`w-full flex items-center gap-3 p-3 text-sm font-medium transition-all duration-300 rounded-lg ${activeTab === 'live-map' ? 'bg-white/10 text-white shadow-[inset_0_0_12px_rgba(255,255,255,0.05)]' : 'text-white/50 hover:bg-white/5 hover:text-white'}`}
          >
            <Globe className="w-4 h-4" /> Live Map
          </button>
          <button 
            onClick={() => setActiveTab('map')}
            className={`w-full flex items-center gap-3 p-3 text-sm font-medium transition-all duration-300 rounded-lg ${activeTab === 'map' ? 'bg-white/10 text-white shadow-[inset_0_0_12px_rgba(255,255,255,0.05)]' : 'text-white/50 hover:bg-white/5 hover:text-white'}`}
          >
            <MapIcon className="w-4 h-4" /> Real-Time Detection
          </button>
          <button 
            onClick={() => setActiveTab('prediction')}
            className={`w-full flex items-center gap-3 p-3 text-sm font-medium transition-all duration-300 rounded-lg ${activeTab === 'prediction' ? 'bg-white/10 text-white shadow-[inset_0_0_12px_rgba(255,255,255,0.05)]' : 'text-white/50 hover:bg-white/5 hover:text-white'}`}
          >
            <Activity className="w-4 h-4" /> Prediction Engine
          </button>
          <button 
            onClick={() => setActiveTab('swarm')}
            className={`w-full flex items-center gap-3 p-3 text-sm font-medium transition-all duration-300 rounded-lg ${activeTab === 'swarm' ? 'bg-white/10 text-white shadow-[inset_0_0_12px_rgba(255,255,255,0.05)]' : 'text-white/50 hover:bg-white/5 hover:text-white'}`}
          >
            <Navigation className="w-4 h-4" /> Drone Swarm Control
          </button>
          <button 
            onClick={() => setActiveTab('intelligence')}
            className={`w-full flex items-center gap-3 p-3 text-sm font-medium transition-all duration-300 rounded-lg ${activeTab === 'intelligence' ? 'bg-white/10 text-white shadow-[inset_0_0_12px_rgba(255,255,255,0.05)]' : 'text-white/50 hover:bg-white/5 hover:text-white'}`}
          >
            <Radio className="w-4 h-4" /> Global Intelligence
          </button>
        </nav>

        <div className="p-4 border-t border-white/10">
          <div className="flex items-center gap-3 p-3 bg-white/5 border border-white/10 rounded-xl mb-4">
            <div className="w-8 h-8 bg-red-600 text-white flex items-center justify-center rounded-lg font-bold shadow-[0_0_12px_rgba(220,38,38,0.3)]">
              {user.name[0]}
            </div>
            <div className="flex-1 overflow-hidden">
              <p className="text-xs font-bold truncate text-white">{user.name}</p>
              <p className="text-[10px] opacity-50 truncate">{user.email}</p>
            </div>
            <button onClick={onLogout} className="p-1 hover:bg-white/10 rounded text-red-500">
              <LogOut className="w-4 h-4" />
            </button>
          </div>
          <div className="flex justify-between items-center px-2">
            <div className="flex items-center gap-1">
              <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
              <span className="text-[10px] font-mono uppercase">System Online</span>
            </div>
            <span className="text-[10px] font-mono opacity-50">UTC 15:32</span>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col overflow-hidden">
        {criticalAlert && (
          <div className="bg-red-600 text-white px-8 py-3 flex items-center justify-between animate-pulse shrink-0 z-50">
            <div className="flex items-center gap-4">
              <AlertTriangle className="w-6 h-6" />
              <div>
                <p className="text-[10px] font-bold uppercase tracking-widest opacity-80">Critical Prediction Alert</p>
                <h2 className="text-lg font-bold tracking-tighter uppercase leading-none">{criticalAlert.type} DETECTED — {criticalAlert.probability}% PROBABILITY</h2>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <button 
                onClick={() => setActiveTab('prediction')}
                className="px-4 py-2 bg-white text-red-600 text-[10px] font-bold uppercase hover:bg-black hover:text-white transition-colors"
              >
                View Analysis
              </button>
              <button 
                onClick={() => setCriticalAlert(null)}
                className="p-1 hover:bg-white/20 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
        {/* Header */}
        <header className="h-16 border-b border-white/10 flex items-center justify-between px-8 bg-black/40 backdrop-blur-md z-40">
          <div className="flex items-center gap-8">
            <div className="flex items-center gap-4">
              <span className="col-header text-white/40">Current Status</span>
              <div className="flex items-center gap-2 px-3 py-1 bg-red-500/10 border border-red-500/50 text-red-500 text-[10px] font-bold uppercase animate-pulse shadow-[0_0_10px_rgba(239,68,68,0.2)]">
                <AlertTriangle className="w-3 h-3" /> 2 Active Disasters
              </div>
            </div>
            <div className="h-4 w-[1px] bg-white/10" />
            <div className="flex items-center gap-4">
              <span className="col-header text-white/40">Swarms Deployed</span>
              <span className="text-sm font-mono font-bold text-white">12 / 500 Units</span>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 opacity-30 text-white" />
              <input 
                type="text" 
                placeholder="SEARCH REGION..." 
                className="bg-white/5 border border-white/10 px-10 py-2 text-[10px] font-mono focus:outline-none focus:border-red-500/50 w-64 uppercase text-white rounded-lg transition-all"
              />
            </div>
            <button className="p-2 border border-white/10 bg-white/5 hover:bg-white/10 text-white transition-all rounded-lg">
              <Bell className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto p-8">
          {activeTab === 'live-map' && (
            <div className="h-full flex flex-col space-y-8">
              <div className="flex justify-between items-end">
                <div>
                  <h1 className="text-4xl font-bold tracking-tighter uppercase text-white flex items-center gap-3">
                    <Globe className="w-8 h-8 text-red-500" /> Live Operations Map
                  </h1>
                  <p className="text-xs font-mono opacity-50 uppercase mt-2 tracking-widest">Multi-Layer Strategic Overlay • Real-Time Asset Tracking</p>
                </div>
                <div className="flex gap-4">
                  <div className="px-4 py-2 bg-white/5 border border-white/10 rounded-xl flex items-center gap-3">
                    <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
                    <span className="text-[10px] font-mono uppercase text-white/60">Satellite Link: Stable</span>
                  </div>
                  <div className="px-4 py-2 bg-white/5 border border-white/10 rounded-xl flex items-center gap-3">
                    <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse" />
                    <span className="text-[10px] font-mono uppercase text-white/60">Threat Level: Elevated</span>
                  </div>
                </div>
              </div>

              <div className="flex-1 bg-black/40 backdrop-blur-xl border border-white/10 rounded-3xl relative overflow-hidden group min-h-[600px]">
                <Map
                  defaultCenter={{ lat: 20, lng: 0 }}
                  defaultZoom={2}
                  gestureHandling={'greedy'}
                  disableDefaultUI={true}
                  className="w-full h-full"
                  styles={darkMapStyle}
                >
                  {/* Intelligence Flashpoints */}
                  {intelligence.map((item, idx) => (
                    <Marker
                      key={`intel-${idx}`}
                      position={{ lat: item.lat, lng: item.lng }}
                      onClick={() => setSelectedFlashpoint(item)}
                    />
                  ))}

                  {/* Active Disasters (Local) */}
                  {disasters.map(d => (
                    <Marker
                      key={`disaster-${d.id}`}
                      position={{ lat: d.lat, lng: d.lng }}
                    />
                  ))}

                  {/* Google Maps Grounded Disasters */}
                  {mapDisasters.map((d, idx) => (
                    <Marker
                      key={`map-disaster-${idx}`}
                      position={{ lat: d.lat, lng: d.lng }}
                      onClick={() => setSelectedFlashpoint(d)}
                    />
                  ))}

                  {/* Drones */}
                  {drones.map(drone => (
                    <Marker
                      key={`drone-${drone.id}`}
                      position={{ lat: drone.lat, lng: drone.lng }}
                    />
                  ))}

                  {selectedFlashpoint && (
                    <InfoWindow
                      position={{ lat: selectedFlashpoint.lat, lng: selectedFlashpoint.lng }}
                      onCloseClick={() => setSelectedFlashpoint(null)}
                    >
                      <div className="p-2 bg-black text-white rounded-lg max-w-xs">
                        <h3 className="font-bold text-red-400 uppercase text-xs mb-1">{selectedFlashpoint.title}</h3>
                        <p className="text-[10px] opacity-70 leading-relaxed">{selectedFlashpoint.description}</p>
                        <div className="mt-2 flex items-center justify-between">
                          <span className={`px-2 py-0.5 rounded text-[8px] font-bold uppercase ${
                            selectedFlashpoint.severity === 'Critical' ? 'bg-red-500/20 text-red-400' : 'bg-orange-500/20 text-orange-400'
                          }`}>
                            {selectedFlashpoint.severity} Severity
                          </span>
                          {selectedFlashpoint.source && (
                            <a href={selectedFlashpoint.source} target="_blank" rel="noopener noreferrer" className="text-blue-400 hover:underline text-[8px] flex items-center gap-1">
                              SOURCE <ExternalLink className="w-2 h-2" />
                            </a>
                          )}
                        </div>
                      </div>
                    </InfoWindow>
                  )}
                </Map>

                {/* Map Controls & Grounding Links */}
                <div className="absolute bottom-12 right-12 flex flex-col gap-4 max-w-xs">
                  {mapGroundingChunks.length > 0 && (
                    <div className="bg-black/90 backdrop-blur-xl border border-white/10 p-4 rounded-2xl space-y-2 shadow-2xl">
                      <h3 className="text-[10px] font-bold uppercase tracking-widest text-white/40 mb-2">Data Sources (Google Maps)</h3>
                      <div className="space-y-1">
                        {mapGroundingChunks.map((chunk, idx) => chunk.maps?.uri && (
                          <a 
                            key={`source-${idx}`}
                            href={chunk.maps.uri}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center gap-2 text-[9px] text-blue-400 hover:text-blue-300 transition-colors truncate"
                          >
                            <ExternalLink className="w-3 h-3 shrink-0" />
                            {chunk.maps.title || 'View on Google Maps'}
                          </a>
                        ))}
                      </div>
                    </div>
                  )}
                  <div className="bg-black/90 backdrop-blur-xl border border-white/10 p-4 rounded-2xl space-y-4 shadow-2xl">
                    <h3 className="text-[10px] font-bold uppercase text-white/40 tracking-widest border-b border-white/10 pb-2">Map Layers</h3>
                    <div className="space-y-2">
                      <label className="flex items-center gap-3 cursor-pointer group">
                        <div className="w-3 h-3 rounded bg-red-500 border border-white/20" />
                        <span className="text-[10px] font-mono text-white/60 group-hover:text-white transition-colors">Disaster Zones</span>
                      </label>
                      <label className="flex items-center gap-3 cursor-pointer group">
                        <div className="w-3 h-3 rounded bg-blue-500 border border-white/20" />
                        <span className="text-[10px] font-mono text-white/60 group-hover:text-white transition-colors">Drone Swarms</span>
                      </label>
                      <label className="flex items-center gap-3 cursor-pointer group">
                        <div className="w-3 h-3 rounded bg-orange-500 border border-white/20" />
                        <span className="text-[10px] font-mono text-white/60 group-hover:text-white transition-colors">Geopolitical Intel</span>
                      </label>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button className="flex-1 bg-white/5 border border-white/10 p-3 rounded-xl hover:bg-white/10 transition-all text-white/60 hover:text-white">
                      <Search className="w-4 h-4 mx-auto" />
                    </button>
                    <button className="flex-1 bg-white/5 border border-white/10 p-3 rounded-xl hover:bg-white/10 transition-all text-white/60 hover:text-white">
                      <Navigation className="w-4 h-4 mx-auto" />
                    </button>
                  </div>
                </div>

                {/* Legend */}
                <div className="absolute top-12 left-12 bg-black/90 backdrop-blur-xl border border-white/10 p-4 rounded-2xl shadow-2xl">
                  <h3 className="text-[10px] font-bold uppercase text-white/40 tracking-widest mb-3">Legend</h3>
                  <div className="space-y-3">
                    <div className="flex items-center gap-3">
                      <div className="w-2 h-2 bg-red-600 rounded-full shadow-[0_0_8px_rgba(220,38,38,0.5)]" />
                      <span className="text-[9px] font-mono text-white/80 uppercase">Critical Threat</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="w-2 h-2 bg-blue-500 rounded-full shadow-[0_0_8px_rgba(59,130,246,0.5)]" />
                      <span className="text-[9px] font-mono text-white/80 uppercase">Active Drone</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="w-2 h-2 bg-orange-500 rounded-full shadow-[0_0_8px_rgba(249,115,22,0.5)]" />
                      <span className="text-[9px] font-mono text-white/80 uppercase">High Risk Area</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'map' && (
            <div className="grid grid-cols-3 gap-8">
              <div className="col-span-2 space-y-8">
                {/* Map Placeholder */}
                <div className="aspect-video bg-black/40 border border-white/10 rounded-2xl relative overflow-hidden shadow-2xl">
                  <div className="absolute inset-0 opacity-10 pointer-events-none" style={{ backgroundImage: 'radial-gradient(circle, #fff 1px, transparent 1px)', backgroundSize: '20px 20px' }} />
                  <div className="absolute top-4 left-4 bg-red-600 text-white px-3 py-1 text-[10px] font-mono uppercase rounded shadow-lg">Live Satellite Feed: Sector 7-G</div>
                  
                  {/* Mock Map Markers */}
                  {disasters.map(d => (
                    <div 
                      key={d.id}
                      className="absolute transform -translate-x-1/2 -translate-y-1/2 group cursor-pointer"
                      style={{ left: `${(d.lng - 70) * 10}%`, top: `${(35 - d.lat) * 10}%` }}
                    >
                      <div className="w-6 h-6 bg-red-600/20 rounded-full flex items-center justify-center animate-ping absolute inset-0" />
                      <div className="w-6 h-6 bg-red-600 border-2 border-white rounded-full flex items-center justify-center relative z-10 shadow-[0_0_15px_rgba(220,38,38,0.5)]">
                        <AlertTriangle className="w-3 h-3 text-white" />
                      </div>
                      <div className="absolute left-8 top-0 bg-black/90 backdrop-blur-md border border-white/10 text-white p-2 text-[10px] font-mono whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity rounded shadow-2xl z-20">
                        {d.type}: {d.location}<br/>SEVERITY: {d.severity}
                      </div>
                    </div>
                  ))}

                  {/* Drone Markers */}
                  {drones.map(drone => (
                    <div 
                      key={drone.id}
                      className="absolute w-2 h-2 bg-blue-500 rounded-full border border-white transition-all duration-1000 shadow-[0_0_8px_rgba(59,130,246,0.5)]"
                      style={{ left: `${(drone.lng - 70) * 10}%`, top: `${(35 - drone.lat) * 10}%` }}
                    />
                  ))}
                </div>

                {/* Active Disasters List */}
                <div className="bg-white/5 border border-white/10 rounded-2xl overflow-hidden">
                  <div className="p-4 border-b border-white/10 flex justify-between items-center bg-white/5">
                    <h2 className="text-xs font-bold uppercase tracking-widest text-white">Active Disaster Logs</h2>
                    <span className="text-[10px] font-mono opacity-50">REAL-TIME SYNC ENABLED</span>
                  </div>
                  <div className="p-2">
                    <div className="data-row opacity-30">
                      <div className="col-header text-white">ID</div>
                      <div className="col-header text-white">TYPE</div>
                      <div className="col-header text-white">LOCATION</div>
                      <div className="col-header text-white">SEVERITY</div>
                      <div className="col-header text-white">TIMESTAMP</div>
                    </div>
                    {disasters.map(d => (
                      <div key={d.id} className="data-row border-b border-white/5 last:border-0 hover:bg-white/5 transition-colors">
                        <div className="data-value text-white/70">#{d.id}</div>
                        <div className="font-bold uppercase text-[11px] text-white">{d.type}</div>
                        <div className="text-[11px] text-white/70">{d.location}</div>
                        <div className={`text-[10px] font-bold uppercase ${d.severity === 'High' ? 'text-red-500' : 'text-orange-500'}`}>
                          {d.severity}
                        </div>
                        <div className="data-value text-[10px] opacity-40 text-white">{new Date(d.timestamp).toLocaleTimeString()}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="space-y-8">
                {/* Stats */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-white/5 border border-white/10 p-4 rounded-2xl">
                    <p className="col-header text-white/40 mb-1">Risk Index</p>
                    <p className="text-3xl font-mono font-bold text-white">78%</p>
                    <div className="w-full bg-white/10 h-1 mt-2 rounded-full overflow-hidden">
                      <div className="bg-red-600 h-full w-[78%] shadow-[0_0_8px_rgba(220,38,38,0.4)]" />
                    </div>
                  </div>
                  <div className="bg-white/5 border border-white/10 p-4 rounded-2xl">
                    <p className="col-header text-white/40 mb-1">Sensors Active</p>
                    <p className="text-3xl font-mono font-bold text-white">1.2K</p>
                    <p className="text-[10px] text-green-500 font-bold mt-2">99.8% UPTIME</p>
                  </div>
                </div>

                {/* Alerts Feed */}
                <div className="bg-white/5 border border-white/10 h-[500px] flex flex-col rounded-2xl overflow-hidden">
                  <div className="p-4 border-b border-white/10 flex items-center gap-2 bg-white/5">
                    <Bell className="w-4 h-4 text-red-500" />
                    <h2 className="text-xs font-bold uppercase tracking-widest text-white">Intelligence Feed</h2>
                  </div>
                  <div className="flex-1 overflow-y-auto p-4 space-y-4">
                    {[1, 2, 3, 4, 5].map(i => (
                      <div key={i} className="border-l-2 border-red-500/50 pl-4 py-1 hover:bg-white/5 transition-colors rounded-r-lg">
                        <p className="text-[10px] font-mono opacity-30 text-white">15:32:0{i} UTC</p>
                        <p className="text-xs font-bold mt-1 text-white/90">SATELLITE ANOMALY DETECTED</p>
                        <p className="text-[10px] opacity-50 mt-1 text-white">Thermal signature increase in Sector 4-B. Deploying reconnaissance drone.</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'prediction' && (
            <div className="space-y-8">
              <div className="grid grid-cols-3 gap-8">
                <div className="col-span-2 bg-white/5 border border-white/10 p-6 rounded-2xl">
                  <h2 className="text-xs font-bold uppercase tracking-widest mb-6 text-white/60">Multi-Modal Risk Prediction</h2>
                  <div className="h-[400px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={predictionData}>
                        <defs>
                          <linearGradient id="colorRisk" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#EF4444" stopOpacity={0.3}/>
                            <stop offset="95%" stopColor="#EF4444" stopOpacity={0}/>
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                        <XAxis dataKey="time" tick={{fontSize: 10, fontFamily: 'monospace', fill: 'rgba(255,255,255,0.4)'}} />
                        <YAxis tick={{fontSize: 10, fontFamily: 'monospace', fill: 'rgba(255,255,255,0.4)'}} />
                        <Tooltip 
                          contentStyle={{ backgroundColor: '#141414', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px', fontSize: '10px', fontFamily: 'monospace' }}
                          itemStyle={{ color: '#fff' }}
                        />
                        <Area type="monotone" dataKey="risk" stroke="#EF4444" fillOpacity={1} fill="url(#colorRisk)" />
                        <Line type="monotone" dataKey="seismic" stroke="#fff" strokeDasharray="5 5" opacity={0.3} />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>
                <div className="bg-white/5 border border-white/10 p-6 rounded-2xl">
                  <h2 className="text-xs font-bold uppercase tracking-widest mb-6 text-white/60">AI Prediction Summary</h2>
                  <div className="space-y-6">
                    <div>
                      <p className="col-header text-white/40">Probability of Earthquake (72h)</p>
                      <p className="text-2xl font-mono font-bold text-red-500">85.4%</p>
                      <p className="text-[10px] opacity-40 text-white">Confidence Level: High</p>
                    </div>
                    <div>
                      <p className="col-header text-white/40">Flood Risk (Next 24h)</p>
                      <p className="text-2xl font-mono font-bold text-orange-500">42.1%</p>
                      <p className="text-[10px] opacity-40 text-white">Based on precipitation models</p>
                    </div>
                    <div className="pt-6 border-t border-white/10">
                      <button className="w-full bg-red-600 text-white p-3 text-xs font-bold uppercase hover:bg-red-700 transition-all rounded-xl shadow-[0_0_20px_rgba(220,38,38,0.2)]">
                        Run Deep Analysis
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'swarm' && (
            <div className="space-y-8">
              {/* Swarm Map View */}
              <div className="bg-white/5 border border-white/10 p-6 rounded-2xl relative overflow-hidden">
                <div className="absolute inset-0 opacity-5 pointer-events-none" style={{ backgroundImage: 'radial-gradient(circle, #fff 1px, transparent 1px)', backgroundSize: '20px 20px' }} />
                <div className="flex justify-between items-center mb-6">
                  <h2 className="text-xs font-bold uppercase tracking-widest flex items-center gap-2">
                    <MapIcon className="w-4 h-4 text-red-500" /> Live Swarm Deployment Map
                  </h2>
                  <div className="flex gap-4 text-[10px] font-mono uppercase opacity-50">
                    <span>Active Units: {drones.filter(d => d.status === 'Active').length}</span>
                    <span>Charging: {drones.filter(d => d.status === 'Charging').length}</span>
                  </div>
                </div>
                <div className="aspect-[21/9] bg-black/40 rounded-xl border border-white/10 relative overflow-hidden">
                  {/* Simple Map Visualization */}
                  <div className="absolute inset-0 opacity-20" style={{ 
                    backgroundImage: 'linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)',
                    backgroundSize: '40px 40px'
                  }} />
                  {drones.map(drone => (
                    <div 
                      key={drone.id}
                      className={`absolute w-4 h-4 -ml-2 -mt-2 transition-all duration-1000 ease-in-out flex items-center justify-center`}
                      style={{ 
                        left: `${((drone.lng + 180) / 360) * 100}%`, 
                        top: `${((90 - drone.lat) / 180) * 100}%` 
                      }}
                    >
                      <div className={`w-2 h-2 rounded-full ${drone.status === 'Active' ? 'bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.6)]' : 'bg-orange-500'} animate-pulse`} />
                      <div className="absolute top-4 text-[8px] font-mono whitespace-nowrap bg-black/80 px-1 rounded border border-white/10">
                        {drone.id}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-4 gap-6">
                {drones.map(drone => (
                  <div key={drone.id} className="bg-white/5 border border-white/10 p-5 rounded-2xl group hover:bg-white/10 transition-all duration-300 hover:scale-[1.02] hover:shadow-2xl hover:shadow-red-500/10">
                    <div className="flex justify-between items-start mb-4">
                      <div className="p-2 bg-white/5 rounded-lg">
                        <Navigation className="w-5 h-5 text-red-500" />
                      </div>
                      <div className={`px-2 py-1 text-[8px] font-bold uppercase rounded-md border ${drone.status === 'Active' ? 'border-green-500/50 text-green-500 bg-green-500/10' : 'border-orange-500/50 text-orange-500 bg-orange-500/10'}`}>
                        {drone.status}
                      </div>
                    </div>
                    <h3 className="text-xs font-bold font-mono text-white/90">{drone.id}</h3>
                    <div className="mt-4 space-y-3">
                      <div className="flex justify-between items-center">
                        <span className="text-[10px] uppercase opacity-50 font-medium">Battery Status</span>
                        <span className={`text-[10px] font-mono font-bold ${drone.battery > 50 ? 'text-green-500' : drone.battery > 20 ? 'text-yellow-500' : 'text-red-500'}`}>
                          {Math.floor(drone.battery)}%
                        </span>
                      </div>
                      <div className="w-full bg-white/5 h-1.5 rounded-full overflow-hidden">
                        <div 
                          className={`h-full transition-all duration-500 ${drone.battery > 50 ? 'bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.4)]' : drone.battery > 20 ? 'bg-yellow-500 shadow-[0_0_8px_rgba(234,179,8,0.4)]' : 'bg-red-600 shadow-[0_0_8px_rgba(220,38,38,0.4)]'}`} 
                          style={{ width: `${drone.battery}%` }} 
                        />
                      </div>
                      <div className="flex justify-between items-center pt-2 border-t border-white/5">
                        <span className="text-[10px] uppercase opacity-50">Coordinates</span>
                        <span className="text-[10px] font-mono text-white/70">{drone.lat.toFixed(4)}, {drone.lng.toFixed(4)}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Mission Event Logs */}
              <div className="bg-white/5 border border-white/10 rounded-2xl overflow-hidden shadow-2xl">
                <div className="p-4 border-b border-white/10 flex flex-col md:flex-row justify-between items-center gap-4 bg-white/5">
                  <div className="flex items-center gap-2">
                    <Activity className="w-4 h-4 text-red-500" />
                    <h2 className="text-xs font-bold uppercase tracking-widest text-white">Mission Event Logs</h2>
                  </div>
                  <div className="flex flex-wrap gap-2 justify-center">
                    {(['all', 'deployment', 'status', 'completion'] as const).map((type) => (
                      <button
                        key={type}
                        onClick={() => setMissionFilter(type)}
                        className={`px-3 py-1 text-[8px] font-bold uppercase rounded-md border transition-all ${
                          missionFilter === type 
                            ? 'bg-red-600 border-red-500 text-white shadow-[0_0_10px_rgba(220,38,38,0.3)]' 
                            : 'bg-white/5 border-white/10 text-white/40 hover:text-white hover:bg-white/10'
                        }`}
                      >
                        {type === 'all' ? 'All Events' : type === 'status' ? 'Status Changes' : type === 'completion' ? 'Mission Completions' : 'Deployments'}
                      </button>
                    ))}
                  </div>
                  <span className="hidden lg:block text-[10px] font-mono opacity-50 uppercase tracking-widest">Chronological Operations Feed</span>
                </div>
                <div className="p-6 space-y-4 max-h-[400px] overflow-y-auto">
                  {missionLogs.length > 0 ? (
                    missionLogs
                      .filter(log => missionFilter === 'all' || log.type === missionFilter)
                      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
                      .map((log) => (
                      <div key={log.id} className="flex gap-6 items-start group hover:bg-white/5 p-3 rounded-xl transition-colors border-l-2 border-transparent hover:border-red-500/50">
                        <div className="flex flex-col items-center gap-2 pt-1">
                          <div className={`w-2 h-2 rounded-full ${
                            log.type === 'deployment' ? 'bg-blue-500 shadow-[0_0_8px_rgba(59,130,246,0.5)]' :
                            log.type === 'status' ? 'bg-orange-500 shadow-[0_0_8px_rgba(249,115,22,0.5)]' :
                            'bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.5)]'
                          }`} />
                          <div className="w-[1px] flex-1 bg-white/10 group-last:hidden" />
                        </div>
                        <div className="flex-1 space-y-1">
                          <div className="flex justify-between items-center">
                            <span className={`text-[9px] font-bold uppercase tracking-widest ${
                              log.type === 'deployment' ? 'text-blue-400' :
                              log.type === 'status' ? 'text-orange-400' :
                              'text-green-400'
                            }`}>
                              {log.type}
                            </span>
                            <span className="text-[10px] font-mono opacity-30 text-white">
                              {new Date(log.timestamp).toLocaleTimeString()} | {new Date(log.timestamp).toLocaleDateString()}
                            </span>
                          </div>
                          <p className="text-sm text-white/80 leading-relaxed">{log.description}</p>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="text-center py-12 opacity-30">
                      <Radio className="w-8 h-8 mx-auto mb-4 animate-pulse" />
                      <p className="text-[10px] font-mono uppercase tracking-widest">No mission logs recorded</p>
                    </div>
                  )}
                  {missionLogs.length > 0 && missionLogs.filter(log => missionFilter === 'all' || log.type === missionFilter).length === 0 && (
                    <div className="text-center py-12 opacity-30">
                      <Search className="w-8 h-8 mx-auto mb-4" />
                      <p className="text-[10px] font-mono uppercase tracking-widest">No matching logs found for this filter</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'intelligence' && (
            <div className="max-w-6xl mx-auto space-y-8">
              <div className="flex justify-between items-end border-b border-white/10 pb-6">
                <div>
                  <h1 className="text-4xl font-bold tracking-tighter uppercase text-white flex items-center gap-3">
                    <Radio className="w-8 h-8 text-red-500 animate-pulse" /> Global Intelligence
                  </h1>
                  <p className="text-xs font-mono opacity-50 uppercase mt-2 tracking-widest">Grounded via Google Search • Real-time Strategic Sync</p>
                </div>
                <button 
                  onClick={fetchIntelligence}
                  disabled={loadingIntel}
                  className="px-6 py-3 bg-red-600/10 border border-red-500/30 text-red-500 text-[10px] font-bold uppercase hover:bg-red-600 hover:text-white transition-all rounded-xl disabled:opacity-50 shadow-[0_0_30px_rgba(220,38,38,0.1)] flex items-center gap-2"
                >
                  {loadingIntel ? (
                    <>
                      <div className="w-3 h-3 border-2 border-red-500/30 border-t-red-500 rounded-full animate-spin" />
                      SCANNING...
                    </>
                  ) : (
                    <>
                      <Zap className="w-3 h-3" /> REFRESH INTEL
                    </>
                  )}
                </button>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                <div className="lg:col-span-2 space-y-6">
                  {/* Global Flashpoints Heatmap (Improved) */}
                  <div className="bg-black/40 backdrop-blur-xl border border-white/10 p-8 rounded-3xl relative overflow-hidden group">
                    <div className="flex justify-between items-center mb-6">
                      <h2 className="text-xl font-bold uppercase tracking-tight text-white flex items-center gap-3">
                        <Globe className="w-6 h-6 text-red-500" /> Strategic Flashpoint Heatmap
                      </h2>
                      <div className="flex items-center gap-4">
                        <div className="flex items-center gap-2">
                          <div className="w-2 h-2 bg-red-500 rounded-full" />
                          <span className="text-[10px] font-mono text-white/40 uppercase">Critical</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="w-2 h-2 bg-orange-500 rounded-full" />
                          <span className="text-[10px] font-mono text-white/40 uppercase">High</span>
                        </div>
                      </div>
                    </div>
                    
                    <div className="aspect-[21/9] bg-black/60 rounded-2xl border border-white/10 relative overflow-hidden mb-8">
                      <Map
                        defaultCenter={{ lat: 20, lng: 0 }}
                        defaultZoom={2}
                        gestureHandling={'greedy'}
                        disableDefaultUI={true}
                        className="w-full h-full"
                        styles={darkMapStyle}
                      >
                        {intelligence.map((item, idx) => (
                          <Marker
                            key={`intel-map-main-${idx}`}
                            position={{ lat: item.lat, lng: item.lng }}
                            onClick={() => setSelectedFlashpoint(item)}
                          />
                        ))}
                      </Map>
                    </div>

                    {/* Selected Flashpoint Detail */}
                    {selectedFlashpoint && (
                      <div className="bg-white/5 border border-white/10 p-6 rounded-2xl animate-in fade-in slide-in-from-bottom-4 duration-500">
                        <div className="flex justify-between items-start mb-4">
                          <h3 className="text-lg font-bold text-white uppercase tracking-tight">{selectedFlashpoint.title}</h3>
                          <button onClick={() => setSelectedFlashpoint(null)} className="p-1 hover:bg-white/10 rounded text-white/40 hover:text-white">
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                        <p className="text-sm text-white/60 leading-relaxed mb-4">{selectedFlashpoint.description}</p>
                        <div className="flex items-center gap-6">
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] font-mono text-white/30 uppercase">Involved:</span>
                            <div className="flex gap-2">
                              {selectedFlashpoint.involvedParties?.map((p: string, i: number) => (
                                <span key={i} className="text-[10px] font-mono text-red-500">{p}</span>
                              ))}
                            </div>
                          </div>
                          <a href={selectedFlashpoint.source} target="_blank" rel="noopener noreferrer" className="text-[10px] font-mono text-blue-400 hover:underline">ACCESS SOURCE ↗</a>
                        </div>
                      </div>
                    )}
                  </div>

                  {loadingIntel ? (
                    <div className="h-96 flex flex-col items-center justify-center space-y-6 bg-black/40 backdrop-blur-xl border border-white/10 rounded-3xl">
                      <div className="relative">
                        <div className="w-16 h-16 border-4 border-white/5 border-t-red-600 rounded-full animate-spin" />
                        <div className="absolute inset-0 flex items-center justify-center">
                          <Globe className="w-6 h-6 text-red-600/50 animate-pulse" />
                        </div>
                      </div>
                      <div className="text-center space-y-2">
                        <p className="text-[10px] font-mono animate-pulse text-white/60 uppercase tracking-[0.3em]">Interrogating Global Data Streams</p>
                        <p className="text-[8px] font-mono text-white/20 uppercase">Bypassing local firewalls • Accessing satellite archives</p>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-6">
                      {intelligence.length > 0 ? (
                        intelligence.map((item, idx) => (
                          <div key={idx} className="bg-black/40 backdrop-blur-xl border border-white/10 p-8 rounded-3xl group hover:bg-white/[0.02] transition-all duration-500 relative overflow-hidden">
                            <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
                              <Shield className="w-24 h-24 -mr-8 -mt-8 rotate-12" />
                            </div>
                            
                            <div className="flex justify-between items-start mb-6 relative z-10">
                              <div className="space-y-1">
                                <div className="flex items-center gap-3">
                                  <span className={`px-2 py-0.5 text-[8px] font-bold uppercase rounded border ${
                                    item.severity === 'Critical' ? 'border-red-500 text-red-500 bg-red-500/10' : 
                                    item.severity === 'High' ? 'border-orange-500 text-orange-500 bg-orange-500/10' :
                                    'border-blue-500 text-blue-500 bg-blue-500/10'
                                  }`}>
                                    {item.severity}
                                  </span>
                                  <span className="text-[10px] font-mono text-white/30 uppercase tracking-widest">Sector {Math.floor(Math.random() * 99)}</span>
                                </div>
                                <h2 className="text-xl font-bold uppercase tracking-tight text-white group-hover:text-red-500 transition-colors">{item.title}</h2>
                              </div>
                              <div className="text-right">
                                <p className="text-[10px] font-mono text-white/30 uppercase">Timestamp</p>
                                <p className="text-[10px] font-mono text-white/60">{new Date().toLocaleTimeString()}</p>
                              </div>
                            </div>

                            <p className="text-sm text-white/70 leading-relaxed mb-6 relative z-10 max-w-2xl">{item.description}</p>
                            
                            {item.involvedParties && (
                              <div className="flex flex-wrap gap-2 mb-8 relative z-10">
                                {item.involvedParties.map((party: string, pIdx: number) => (
                                  <span key={pIdx} className="px-3 py-1 bg-white/5 text-[9px] font-mono uppercase border border-white/10 text-white/50 rounded-lg group-hover:border-white/20 transition-colors">
                                    {party}
                                  </span>
                                ))}
                              </div>
                            )}

                            <div className="flex justify-between items-center pt-6 border-t border-white/5 relative z-10">
                              <a 
                                href={item.source} 
                                target="_blank" 
                                rel="noopener noreferrer"
                                className="text-[10px] font-mono flex items-center gap-2 text-blue-400 hover:text-blue-300 transition-colors group/link"
                              >
                                <Globe className="w-3 h-3 group-hover/link:rotate-12 transition-transform" /> 
                                <span className="underline underline-offset-4">ENCRYPTED SOURCE ↗</span>
                              </a>
                              <div className="flex items-center gap-4 text-[10px] font-mono text-white/30">
                                <span>LAT: {item.lat?.toFixed(4)}</span>
                                <span>LNG: {item.lng?.toFixed(4)}</span>
                              </div>
                            </div>
                          </div>
                        ))
                      ) : (
                        <div className="h-64 flex flex-col items-center justify-center space-y-4 bg-black/40 backdrop-blur-xl border border-white/10 rounded-3xl">
                          <Radio className="w-12 h-12 text-white/10 animate-pulse" />
                          <p className="text-[10px] font-mono text-white/30 uppercase tracking-[0.2em]">No Active Intelligence Streams</p>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="space-y-8">
                  {/* Intelligence Map Overlay */}
                  <div className="bg-black/40 backdrop-blur-xl border border-white/10 p-6 rounded-3xl">
                    <h2 className="text-[10px] font-bold uppercase mb-6 flex items-center gap-2 text-white/60 tracking-widest">
                      <MapIcon className="w-3 h-3 text-red-500" /> Global Flashpoints
                    </h2>
                    <div className="aspect-square bg-black/60 rounded-2xl border border-white/10 relative overflow-hidden group">
                      <Map
                        defaultCenter={{ lat: 20, lng: 0 }}
                        defaultZoom={1}
                        gestureHandling={'none'}
                        disableDefaultUI={true}
                        className="w-full h-full"
                        styles={darkMapStyle}
                      >
                        {intelligence.map((item, idx) => (
                          <Marker
                            key={`intel-map-overlay-${idx}`}
                            position={{ lat: item.lat, lng: item.lng }}
                          />
                        ))}
                      </Map>
                    </div>
                    <div className="mt-6 space-y-3">
                      <div className="flex items-center justify-between text-[10px] font-mono">
                        <span className="text-white/40 uppercase">Active Nodes</span>
                        <span className="text-white/80">{intelligence.length}</span>
                      </div>
                      <div className="flex items-center justify-between text-[10px] font-mono">
                        <span className="text-white/40 uppercase">Threat Level</span>
                        <span className="text-red-500 font-bold uppercase">Elevated</span>
                      </div>
                    </div>
                  </div>

                  <div className="p-8 bg-red-500/[0.03] border border-red-500/20 rounded-3xl relative overflow-hidden group">
                    <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:opacity-10 transition-opacity">
                      <Zap className="w-16 h-16 text-red-500" />
                    </div>
                    <div className="flex items-center gap-3 mb-4 relative z-10">
                      <div className="p-2 bg-red-500/10 rounded-lg">
                        <AlertTriangle className="w-5 h-5 text-red-500" />
                      </div>
                      <h3 className="text-xs font-bold text-red-500 uppercase tracking-widest">Strategic Advisory</h3>
                    </div>
                    <p className="text-[11px] text-white/50 leading-relaxed relative z-10">
                      Intelligence synthesis complete. Automated drone swarms in affected sectors have been initialized for rapid deployment. Geopolitical escalations in Sectors 4-9 may impact satellite availability. Maintain mesh-node redundancy protocols.
                    </p>
                    <button className="mt-6 w-full py-3 bg-white/5 border border-white/10 rounded-xl text-[10px] font-bold uppercase text-white/70 hover:bg-white/10 hover:text-white transition-all relative z-10">
                      View Deployment Protocols
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
    </APIProvider>
  );
}
