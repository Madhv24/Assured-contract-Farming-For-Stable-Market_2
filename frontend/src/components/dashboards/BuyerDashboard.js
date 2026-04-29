import React, { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useNavigate } from 'react-router-dom';
import { 
  Leaf, 
  LogOut, 
  User, 
  MapPin, 
  Crop, 
  FileText, 
  Image as ImageIcon,
  Users,
  CheckCircle,
  XCircle,
  Clock,
  Edit,
  Upload,
  Trash2,
  Send,
  Eye,
  Search,
  TrendingUp,
  ChevronDown,
  Bell,
  MessageCircle
} from 'lucide-react';
import axios from 'axios';
import toast from 'react-hot-toast';
import FileUpload from '../common/FileUpload';
import { io } from 'socket.io-client';
import ProfileDetailView from '../common/ProfileDetailView';
import ProgressUpdates from './ProgressUpdates';
import CreateContractModal from '../common/CreateContractModal';
import NotificationCenter from '../common/NotificationCenter';
import Chat from '../common/Chat';

const BuyerDashboard = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('overview');
  const [editMode, setEditMode] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [formData, setFormData] = useState({});
  const [availableFarmers, setAvailableFarmers] = useState([]);
  const [incomingRequests, setIncomingRequests] = useState([]);
  const [showProfileDetail, setShowProfileDetail] = useState(false);
  const [selectedProfile, setSelectedProfile] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [filteredFarmers, setFilteredFarmers] = useState([]);
  const [contracts, setContracts] = useState([]);
  const [selectedContract, setSelectedContract] = useState(null);
  const [isCreateContractOpen, setIsCreateContractOpen] = useState(false);
  const [selectedFarmerForContract, setSelectedFarmerForContract] = useState(null);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [selectedChatContract, setSelectedChatContract] = useState(null);
  const [unreadNotifications, setUnreadNotifications] = useState(0);

  const backendBase = process.env.REACT_APP_API_BASE || (window.location.port === '3000' || window.location.port === '3001' ? 'http://localhost:5000' : '');

  useEffect(() => {
    fetchProfile();
    fetchAvailableFarmers();
    fetchIncomingRequests();
    fetchUnreadNotifications();
    
    // Setup socket for notifications
    const socketBase = process.env.REACT_APP_SOCKET_URL || (window.location.port === '3000' ? 'http://localhost:5000' : undefined);
    const socket = io(socketBase);
    socket.on('new_notification', () => {
      fetchUnreadNotifications();
    });
    
    return () => socket.disconnect();
  }, []);

  const fetchUnreadNotifications = async () => {
    try {
      const response = await axios.get('/api/notifications/unread-count');
      setUnreadNotifications(response.data.count || 0);
    } catch (error) {
      console.error('Error fetching unread notifications:', error);
    }
  };

  useEffect(() => {
    if (profile?._id) {
      fetchContracts();
    }
  }, [profile]);

  useEffect(() => {
    // Real-time availability updates
    const socketBase = process.env.REACT_APP_SOCKET_URL || (window.location.port === '3000' ? 'http://localhost:5000' : undefined);
    const socket = io(socketBase);
    socket.on('availability:update', (payload) => {
      if (payload.entity === 'farmer' && payload.isAvailable === false) {
        // Remove accepted farmer from available and interested lists
        setAvailableFarmers(prev => prev.filter(f => f._id !== payload.id));
        setProfile(prev => ({
          ...prev,
          interestedFarmers: (prev?.interestedFarmers || []).filter(i => i.farmerId?._id !== payload.id)
        }));
      }
    });
    socket.on('contractCreated', () => {
      fetchContracts();
    });
    socket.on('farmerInterest', () => {
      fetchProfile();
    });
    return () => {
      socket.disconnect();
    };
  }, []);

  const fetchProfile = async () => {
    try {
      const response = await axios.get('/api/buyers/profile');
      setProfile(response.data.buyer);
      setFormData({
        name: response.data.buyer.name || '',
        companyName: response.data.buyer.companyName || '',
        contactInfo: response.data.buyer.contactInfo || {},
        cropRequirements: response.data.buyer.cropRequirements || [],
        quantity: response.data.buyer.quantity || '',
        priceRange: response.data.buyer.priceRange || '',
        preferredArea: response.data.buyer.preferredArea || '',
        preferredRegion: response.data.buyer.preferredRegion || ''
      });
    } catch (error) {
      console.error('Error fetching profile:', error);
      toast.error('Failed to fetch profile');
    } finally {
      setLoading(false);
    }
  };

  const fetchAvailableFarmers = async () => {
    try {
      const response = await axios.get('/api/buyers/available-farmers');
      setAvailableFarmers(response.data.farmers);
      setFilteredFarmers(response.data.farmers); // Initialize filtered farmers
    } catch (error) {
      console.error('Error fetching available farmers:', error);
    }
  };

  useEffect(() => {
    const filtered = availableFarmers.filter((farmer) => {
      if (!searchQuery) return true;
      const farmerEntity = farmer.farmerId || {};
      const haystack = [
        farmer.name,
        farmerEntity.name,
        farmer.cropType,
        farmer.crops,
        farmer.supplyCapacity,
        farmer.cropQuality
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(searchQuery.toLowerCase());
    });
    setFilteredFarmers(filtered);
  }, [searchQuery, availableFarmers]);

  const fetchIncomingRequests = async () => {
    try {
      const res = await axios.get('/api/requests/incoming');
      setIncomingRequests(res.data.requests || []);
    } catch (e) {
      // noop
    }
  };

  const fetchContracts = async () => {
    try {
      if (profile?._id) {
        const response = await axios.get('/api/contracts/buyer/' + profile._id);
        setContracts(response.data.contracts || []);
      }
    } catch (error) {
      console.error('Error fetching contracts:', error);
    }
  };

  const openCreateContract = (farmer) => {
    setSelectedFarmerForContract(farmer);
    setIsCreateContractOpen(true);
  };

  const closeCreateContract = () => {
    setIsCreateContractOpen(false);
    setSelectedFarmerForContract(null);
  };

  const handleCreateContract = async (contractData) => {
    try {
      const response = await axios.post('/api/contracts/createContractWithUpload', {
        ...contractData,
        farmerId: selectedFarmerForContract._id,
        buyerId: profile._id
      });
      toast.success('Contract created successfully!');
      setIsCreateContractOpen(false);
      setSelectedFarmerForContract(null);
      fetchContracts();
    } catch (error) {
      console.error('Error creating contract:', error);
      toast.error(error.response?.data?.message || 'Failed to create contract');
    }
  };

  const handleApproveContract = async (contractId) => {
    try {
      await axios.post(`/api/contracts/${contractId}/approve`);
      toast.success('Contract approved successfully!');
      fetchContracts();
    } catch (error) {
      console.error('Error approving contract:', error);
      toast.error(error.response?.data?.message || 'Failed to approve contract');
    }
  };

  const handleDownloadBuyerContract = async (contractId) => {
    try {
      const { data } = await axios.get(`/api/contracts/${contractId}`, { responseType: 'json' });
      const res = await axios.get(`/api/contracts/${contractId}/download`, { responseType: 'blob' });
      const contentDisposition = res.headers['content-disposition'] || '';
      const suggested = (contentDisposition.match(/filename="?(.*)"?/i) || [])[1] || 'contract.pdf';
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', suggested);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (e) {
      toast.error(e.response?.data?.message || 'Failed to download');
    }
  };

  const sendInterestToFarmer = async (farmerProfile) => {
    try {
      const targetFarmerId = farmerProfile?.farmerId?._id || farmerProfile?.farmerId || farmerProfile?._id;
      await axios.post(`/api/buyers/interest-in-farmer/${targetFarmerId}`);
      toast.success('Interest registered successfully!');
      // Remove farmer from available list
      setAvailableFarmers(prev => prev.filter(f => f._id !== farmerProfile._id));
      // Refresh profile to update interested farmers list
      await fetchProfile();
    } catch (error) {
      console.error('Error showing interest:', error);
      toast.error(error.response?.data?.message || 'Failed to register interest');
    }
  };

  const showInterestInFarmer = (farmerProfile) => {
    if (farmerProfile) {
      openProfileDetail(farmerProfile, 'farmer');
    }
  };

  const viewFarmerProfile = async (farmerProfile) => {
    try {
      const targetFarmerId = farmerProfile?.farmerId?._id || farmerProfile?.farmerId || farmerProfile?._id;
      if (!targetFarmerId) {
        openProfileDetail(farmerProfile, 'farmer');
        return;
      }
      const res = await axios.get(`/api/farmers/public/${targetFarmerId}?role=buyer`);
      const { farmer, buyerProfile } = res.data;

      const combinedProfile = {
        ...farmer,
        ...(buyerProfile || {}),
        contactInfo: farmer?.contactInfo || {},
        userId: farmer?.userId,
        farmDetails: farmer?.farmDetails,
        documents: buyerProfile?.documents || [],
        profileRole: buyerProfile ? 'buyer' : 'farmer'
      };

      openProfileDetail(combinedProfile, 'farmer');
    } catch (error) {
      console.error('Failed to load farmer profile', error);
      toast.error('Failed to load farmer profile');
    }
  };



  const openProfileDetail = (profile, type) => {
    setSelectedProfile({ ...profile, type });
    setShowProfileDetail(true);
  };

  const closeProfileDetail = () => {
    setShowProfileDetail(false);
    setSelectedProfile(null);
  };

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const handleInputChange = (field, value) => {
    if (field.includes('.')) {
      const [parent, child] = field.split('.');
      setFormData(prev => ({
        ...prev,
        [parent]: {
          ...prev[parent],
          [child]: value
        }
      }));
    } else {
      setFormData(prev => ({
        ...prev,
        [field]: value
      }));
    }
  };

  const handleCropChange = (index, field, value) => {
    const newCrops = [...formData.cropRequirements];
    newCrops[index] = { ...newCrops[index], [field]: value };
    setFormData(prev => ({
      ...prev,
      cropRequirements: newCrops
    }));
  };

  const addCrop = () => {
    setFormData(prev => ({
      ...prev,
      cropRequirements: [...prev.cropRequirements, {
        cropName: '',
        quantity: '',
        unit: 'kg',
        season: '',
        isActive: true
      }]
    }));
  };

  const removeCrop = (index) => {
    setFormData(prev => ({
      ...prev,
      cropRequirements: prev.cropRequirements.filter((_, i) => i !== index)
    }));
  };

  const saveProfile = async () => {
    try {
      await axios.put('/api/buyers/profile', formData);
      await fetchProfile();
      setEditMode(false);
      toast.success('Profile updated successfully!');
    } catch (error) {
      console.error('Error updating profile:', error);
      toast.error('Failed to update profile');
    }
  };

  const updateFarmerInterest = async (farmerId, status) => {
    try {
      await axios.put(`/api/buyers/farmer-interest/${farmerId}`, { status });
      await fetchProfile();
      toast.success(`Interest ${status} successfully!`);
    } catch (error) {
      console.error('Error updating interest:', error);
      toast.error('Failed to update interest status');
    }
  };

  const deleteFile = async (filename) => {
    try {
      await axios.delete(`/api/buyers/files/${filename}`);
      await fetchProfile();
      toast.success('File deleted successfully!');
    } catch (error) {
      console.error('Error deleting file:', error);
      toast.error('Failed to delete file');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  const tabs = [
    { id: 'overview', label: 'Overview', icon: <Leaf className="w-5 h-5" /> },
    { id: 'profile', label: 'Profile', icon: <User className="w-5 h-5" /> },
    { id: 'contracts', label: 'Contracts', icon: <FileText className="w-5 h-5" /> },
    { id: 'progress', label: 'Progress Tracking', icon: <TrendingUp className="w-5 h-5" /> },
    { id: 'farmers', label: 'All Farmers', icon: <Users className="w-5 h-5" /> },
    { id: 'interests', label: 'Farmer Interests', icon: <Eye className="w-5 h-5" /> },
    { id: 'requests', label: 'Requests', icon: <Send className="w-5 h-5" /> },
    { id: 'messages', label: 'Messages', icon: <MessageCircle className="w-5 h-5" /> }
  ];

  const getStatusIcon = (status) => {
    switch (status) {
      case 'accepted':
        return <CheckCircle className="w-5 h-5 text-green-600" />;
      case 'rejected':
        return <XCircle className="w-5 h-5 text-red-600" />;
      default:
        return <Clock className="w-5 h-5 text-yellow-600" />;
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'accepted':
        return 'bg-green-100 text-green-800';
      case 'rejected':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-yellow-100 text-yellow-800';
    }
  };



  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b sticky top-0 z-30">
        <div className="px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center">
              <button
                className="mr-3 lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-md border hover:bg-gray-50"
                onClick={() => setMobileSidebarOpen(true)}
              >
                <span className="sr-only">Open menu</span>
                <svg className="w-5 h-5 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16M4 18h16"></path></svg>
              </button>
              <Leaf className="w-8 h-8 text-primary-600 mr-2" />
              <span className="text-xl font-bold text-gray-900">Buyer Dashboard</span>
            </div>
            <div className="flex items-center space-x-4">
              <span className="text-gray-700 hidden sm:inline">{user.email}</span>
              
              {/* Notifications Button */}
              <button
                onClick={() => setShowNotifications(true)}
                className="relative inline-flex items-center p-2 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-md"
              >
                <Bell className="w-5 h-5" />
                {unreadNotifications > 0 && (
                  <span className="absolute top-0 right-0 block h-2 w-2 rounded-full bg-red-500 ring-2 ring-white"></span>
                )}
              </button>
              
              <button
                onClick={handleLogout}
                className="inline-flex items-center border border-red-300 text-red-600 hover:bg-red-50 rounded-md px-3 py-2 text-sm"
              >
                <LogOut className="w-4 h-4 mr-2" />
                Logout
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Shell with Sidebar */}
      <div className="flex">
        {/* Sidebar overlay (mobile) */}
        {mobileSidebarOpen && (
          <div className="fixed inset-0 z-40 flex lg:hidden" role="dialog" aria-modal="true">
            <div className="fixed inset-0 bg-gray-900/50" onClick={() => setMobileSidebarOpen(false)}></div>
            <div className="relative mr-16 flex w-full max-w-xs">
              <div className="flex grow flex-col gap-y-2 overflow-y-auto bg-white px-4 py-4 border-r">
                <div className="flex items-center justify-between mb-2">
                  <span className="font-semibold">Menu</span>
                  <button className="p-2 rounded hover:bg-gray-100" onClick={() => setMobileSidebarOpen(false)}>
                    <XCircle className="w-5 h-5 text-gray-600" />
                  </button>
                </div>
                {tabs.map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => { setActiveTab(tab.id); setMobileSidebarOpen(false); }}
                    className={`flex items-center gap-3 rounded-md px-3 py-2 text-sm transition ${activeTab === tab.id ? 'bg-green-100 text-green-800' : 'text-gray-700 hover:bg-gray-50'}`}
                  >
                    {tab.icon}
                    <span>{tab.label}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Desktop Sidebar */}
        <aside className={`${sidebarCollapsed ? 'w-16' : 'w-64'} hidden lg:flex sticky top-16 self-start h-[calc(100vh-4rem)] z-20 flex-col border-r bg-white` }>
          <div className="flex items-center justify-between px-3 py-3 border-b">
            <span className={`text-sm font-medium text-gray-700 ${sidebarCollapsed ? 'hidden' : 'block'}`}>Navigation</span>
            <button className="p-2 rounded hover:bg-gray-50" onClick={() => setSidebarCollapsed(!sidebarCollapsed)}>
              <ChevronDown className={`w-4 h-4 text-gray-600 transform ${sidebarCollapsed ? '-rotate-90' : 'rotate-90'}`} />
            </button>
          </div>
          <nav className="flex-1 overflow-y-auto px-2 py-3 space-y-1">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`w-full flex items-center ${sidebarCollapsed ? 'justify-center' : 'justify-start'} gap-3 rounded-md px-3 py-2 text-sm transition ${activeTab === tab.id ? 'bg-green-100 text-green-800' : 'text-gray-700 hover:bg-gray-50'}`}
                title={sidebarCollapsed ? tab.label : undefined}
              >
                {tab.icon}
                {!sidebarCollapsed && <span>{tab.label}</span>}
              </button>
            ))}
          </nav>
        </aside>

        {/* Main Content */}
        <main className="flex-1 py-6 px-4 sm:px-6 lg:px-8">
        {/* Overview Tab */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            <div className="grid md:grid-cols-4 gap-6">
              <div className="card">
                <div className="card-body text-center">
                  <Users className="w-12 h-12 text-primary-600 mx-auto mb-2" />
                  <h3 className="text-2xl font-bold text-gray-900">
                    {profile?.interestedFarmers?.length || 0}
                  </h3>
                  <p className="text-gray-600">Farmer Interests</p>
                </div>
              </div>
              
              <div className="card">
                <div className="card-body text-center">
                  <Crop className="w-12 h-12 text-primary-600 mx-auto mb-2" />
                  <h3 className="text-2xl font-bold text-gray-900">
                    {profile?.cropRequirements?.length || 0}
                  </h3>
                  <p className="text-gray-600">Crop Requirements</p>
                </div>
              </div>
              
              <div className="card">
                <div className="card-body text-center">
                  <MapPin className="w-12 h-12 text-primary-600 mx-auto mb-2" />
                  <h3 className="text-2xl font-bold text-gray-900">
                    {profile?.preferredArea || 'Not set'}
                  </h3>
                  <p className="text-gray-600">Preferred Area</p>
                </div>
              </div>
              
              <div className="card">
                <div className="card-body text-center">
                  <Send className="w-12 h-12 text-primary-600 mx-auto mb-2" />
                  <h3 className="text-2xl font-bold text-gray-900">
                    {availableFarmers.length || 0}
                  </h3>
                  <p className="text-gray-600">Available Farmers</p>
                </div>
              </div>
            </div>

            <div className="grid md:grid-cols-2 gap-6">
              <div className="card">
                <div className="card-header">
                  <h3 className="text-lg font-medium text-gray-900">Buyer Information</h3>
                </div>
                <div className="card-body">
                  <p className="text-gray-600">Region: {profile?.preferredRegion || 'Not specified'}</p>
                  <p className="text-gray-600">Area: {profile?.preferredArea || 'Not specified'}</p>
                  <p className="text-gray-600">Price Unit: {profile?.priceRange?.unit || 'Not specified'}</p>
                </div>
              </div>

              <div className="card">
                <div className="card-header">
                  <h3 className="text-lg font-medium text-gray-900">Recent Activities</h3>
                </div>
                <div className="card-body">
                  <div className="space-y-2">
                    {profile?.interestedFarmers?.slice(0, 5).map((interest, index) => (
                      <div key={index} className="text-sm text-gray-600">
                        <span className="font-medium">Farmer Interest:</span> {interest.status} - {new Date(interest.interestDate).toLocaleDateString()}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Profile Tab */}
        {activeTab === 'profile' && (
          <div className="card">
            <div className="card-header flex justify-between items-center">
              <h3 className="text-lg font-medium text-gray-900">Profile Information</h3>
              {editMode ? (
                <div className="space-x-2">
                  <button onClick={saveProfile} className="btn-primary">
                    Save Changes
                  </button>
                  <button onClick={() => setEditMode(false)} className="btn-secondary">
                    Cancel
                  </button>
                </div>
              ) : (
                <button onClick={() => setEditMode(true)} className="btn-outline">
                  <Edit className="w-4 h-4 mr-2" />
                  Edit Profile
                </button>
              )}
            </div>
            <div className="card-body space-y-6">
              {/* Basic Information */}
              <div>
                <h4 className="font-medium text-gray-900 mb-3">Basic Information</h4>
                <div className="grid md:grid-cols-2 gap-4">
                  <div>
                    <label className="form-label">Name</label>
                    <input
                      type="text"
                      value={formData.name || ''}
                      onChange={(e) => handleInputChange('name', e.target.value)}
                      disabled={!editMode}
                      className="form-input disabled:bg-gray-50"
                    />
                  </div>
                  <div>
                    <label className="form-label">Company Name</label>
                    <input
                      type="text"
                      value={formData.companyName || ''}
                      onChange={(e) => handleInputChange('companyName', e.target.value)}
                      disabled={!editMode}
                      className="form-input disabled:bg-gray-50"
                    />
                  </div>
                </div>
              </div>

              {/* Contact Information */}
              <div>
                <h4 className="font-medium text-gray-900 mb-3">Contact Information</h4>
                <div className="grid md:grid-cols-2 gap-4">
                  <div>
                    <label className="form-label">Phone</label>
                    <input
                      type="text"
                      value={formData.contactInfo?.phone || ''}
                      onChange={(e) => handleInputChange('contactInfo.phone', e.target.value)}
                      disabled={!editMode}
                      className="form-input disabled:bg-gray-50"
                    />
                  </div>
                  <div>
                    <label className="form-label">Address</label>
                    <input
                      type="text"
                      value={formData.contactInfo?.address || ''}
                      onChange={(e) => handleInputChange('contactInfo.address', e.target.value)}
                      disabled={!editMode}
                      className="form-input disabled:bg-gray-50"
                    />
                  </div>
                  <div>
                    <label className="form-label">City</label>
                    <input
                      type="text"
                      value={formData.contactInfo?.city || ''}
                      onChange={(e) => handleInputChange('contactInfo.city', e.target.value)}
                      disabled={!editMode}
                      className="form-input disabled:bg-gray-50"
                    />
                  </div>
                  <div>
                    <label className="form-label">State</label>
                    <input
                      type="text"
                      value={formData.contactInfo?.state || ''}
                      onChange={(e) => handleInputChange('contactInfo.state', e.target.value)}
                      disabled={!editMode}
                      className="form-input disabled:bg-gray-50"
                    />
                  </div>
                </div>
              </div>

              {/* Preferences */}
              <div>
                <h4 className="font-medium text-gray-900 mb-3">Preferences</h4>
                <div className="grid md:grid-cols-3 gap-4">
                  <div>
                    <label className="form-label">Preferred Area</label>
                    <input
                      type="text"
                      value={formData.preferredArea || ''}
                      onChange={(e) => handleInputChange('preferredArea', e.target.value)}
                      disabled={!editMode}
                      className="form-input disabled:bg-gray-50"
                    />
                  </div>
                  <div>
                    <label className="form-label">Preferred Region</label>
                    <input
                      type="text"
                      value={formData.preferredRegion || ''}
                      onChange={(e) => handleInputChange('preferredRegion', e.target.value)}
                      disabled={!editMode}
                      className="form-input disabled:bg-gray-50"
                    />
                  </div>
                  <div>
                    <label className="form-label">Price Unit</label>
                    <select
                      value={formData.priceRange?.unit || 'per kg'}
                      onChange={(e) => handleInputChange('priceRange.unit', e.target.value)}
                      disabled={!editMode}
                      className="form-input disabled:bg-gray-50"
                    >
                      <option value="per kg">per kg</option>
                      <option value="per ton">per ton</option>
                      <option value="per quintal">per quintal</option>
                    </select>
                  </div>
                  <div>
                    <label className="form-label">Min Price</label>
                    <input
                      type="number"
                      value={formData.priceRange?.min || ''}
                      onChange={(e) => handleInputChange('priceRange.min', e.target.value)}
                      disabled={!editMode}
                      className="form-input disabled:bg-gray-50"
                    />
                  </div>
                  <div>
                    <label className="form-label">Max Price</label>
                    <input
                      type="number"
                      value={formData.priceRange?.max || ''}
                      onChange={(e) => handleInputChange('priceRange.max', e.target.value)}
                      disabled={!editMode}
                      className="form-input disabled:bg-gray-50"
                    />
                  </div>
                </div>
              </div>

              {/* Crop Requirements */}
              <div>
                <h4 className="font-medium text-gray-900 mb-3">Crop Requirements</h4>
                <div className="space-y-4">
                  {formData.cropRequirements?.map((crop, index) => (
                    <div key={index} className="border rounded-lg p-4">
                      <div className="grid md:grid-cols-4 gap-4">
                        <div>
                          <label className="form-label">Crop Name</label>
                          <input
                            type="text"
                            value={crop.cropName || ''}
                            onChange={(e) => handleCropChange(index, 'cropName', e.target.value)}
                            disabled={!editMode}
                            className="form-input disabled:bg-gray-50"
                          />
                        </div>
                        <div>
                          <label className="form-label">Quantity</label>
                          <input
                            type="number"
                            value={crop.quantity || ''}
                            onChange={(e) => handleCropChange(index, 'quantity', e.target.value)}
                            disabled={!editMode}
                            className="form-input disabled:bg-gray-50"
                          />
                        </div>
                        <div>
                          <label className="form-label">Unit</label>
                          <select
                            value={crop.unit || 'kg'}
                            onChange={(e) => handleCropChange(index, 'unit', e.target.value)}
                            disabled={!editMode}
                            className="form-input disabled:bg-gray-50"
                          >
                            <option value="kg">kg</option>
                            <option value="tons">tons</option>
                            <option value="quintals">quintals</option>
                          </select>
                        </div>
                        <div>
                          <label className="form-label">Season</label>
                          <input
                            type="text"
                            value={crop.season || ''}
                            onChange={(e) => handleCropChange(index, 'season', e.target.value)}
                            disabled={!editMode}
                            className="form-input disabled:bg-gray-50"
                          />
                        </div>
                      </div>
                      {editMode && (
                        <button
                          onClick={() => removeCrop(index)}
                          className="mt-2 text-red-600 hover:text-red-800 text-sm"
                        >
                          <Trash2 className="w-4 h-4 inline mr-1" />
                          Remove Crop
                        </button>
                      )}
                    </div>
                  ))}
                  {editMode && (
                    <button
                      onClick={addCrop}
                      className="btn-outline"
                    >
                      <Crop className="w-4 h-4 mr-2" />
                      Add Crop Requirement
                    </button>
                  )}
                </div>
              </div>

              {/* Documents & Media */}
              <div className="border-t pt-6 space-y-6">
                <div>
                  <h4 className="font-medium text-gray-900 mb-3">Requirement Documents</h4>
                  <FileUpload
                    title="Upload Requirement Documents"
                    description="Upload contracts, standards, or ID proofs"
                    endpoint="/api/buyers/upload-docs"
                    fieldName="documents"
                    acceptedTypes=".pdf,.doc,.docx,.jpg,.jpeg,.png"
                    inputId="buyer-docs-upload"
                    onUploadSuccess={() => fetchProfile()}
                  />
                  <div className="mt-4 space-y-2">
                    {profile?.requirementDocs?.length ? (
                      profile.requirementDocs.map((doc, idx) => (
                        <div key={idx} className="flex items-center justify-between p-3 border rounded">
                          <div className="flex items-center space-x-2 text-sm text-gray-700">
                            <FileText className="w-4 h-4 text-gray-500" />
                            <span>{doc.originalName}</span>
                          </div>
                          <div className="flex items-center space-x-3 text-sm">
                            <a
                              href={`${backendBase}${doc.path}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-primary-600 hover:text-primary-800"
                            >
                              View
                            </a>
                            <button
                              onClick={() => deleteFile(doc.filename)}
                              className="text-red-600 hover:text-red-800"
                            >
                              Delete
                            </button>
                          </div>
                        </div>
                      ))
                    ) : (
                      <p className="text-sm text-gray-500">No documents uploaded yet.</p>
                    )}
                  </div>
                </div>

                <div>
                  <h4 className="font-medium text-gray-900 mb-3">Facility / Warehouse Images</h4>
                  <FileUpload
                    title="Upload Images"
                    description="Upload logistics, storage, or facility images"
                    endpoint="/api/buyers/upload-images"
                    fieldName="images"
                    acceptedTypes=".jpg,.jpeg,.png,.gif,.webp"
                    inputId="buyer-images-upload"
                    onUploadSuccess={() => fetchProfile()}
                  />
                  <div className="mt-4 grid md:grid-cols-3 gap-4">
                    {profile?.images?.length ? (
                      profile.images.map((img, idx) => (
                        <div key={idx} className="relative group">
                          <img
                            src={`${backendBase}${img.path}`}
                            alt={img.originalName}
                            className="w-full h-32 object-cover rounded-lg"
                          />
                        </div>
                      ))
                    ) : (
                      <p className="text-sm text-gray-500 md:col-span-3">No images uploaded yet.</p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Contracts Tab */}
        {activeTab === 'contracts' && (
          <div className="space-y-6">
            <div className="card">
              <div className="card-header">
                <h3 className="text-lg font-medium text-gray-900">My Contracts</h3>
              </div>
              <div className="card-body">
                {contracts.length > 0 ? (
                  <div className="space-y-4">
                    {selectedContract ? (
                      <div>
                        <div className="flex justify-between items-center mb-4">
                          <h4 className="text-lg font-medium text-gray-900">
                            Contract: {selectedContract.title || selectedContract.cropName}
                          </h4>
                          <button
                            onClick={() => setSelectedContract(null)}
                            className="btn-outline text-sm"
                          >
                            ← Back to Contracts
                          </button>
                        </div>
                        <div className="text-sm text-gray-600 mb-4">
                          <p>Farmer: {selectedContract.farmerId?.name || selectedContract.farmerId?.companyName}</p>
                          <p>Description: {selectedContract.description || 'No description'}</p>
                          <p>Agreement Date: {new Date(selectedContract.agreementDate).toLocaleDateString()}</p>
                          <p>Status: {selectedContract.status}</p>
                        </div>
                        {selectedContract.status === 'Pending' && (
                          <div className="p-4 bg-yellow-50 text-yellow-700 rounded">
                            Contract is pending approval by both parties.
                            {!selectedContract.buyerApproved && (
                              <div className="mt-3">
                                <button
                                  onClick={() => handleApproveContract(selectedContract._id)}
                                  className="btn-primary text-sm"
                                >
                                  Approve Contract
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                        {selectedContract.status === 'Active' && (
                          <div className="p-4 bg-green-50 text-green-700 rounded">
                            Contract is active! You can now track farmer progress.
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {contracts.map((contract, index) => (
                          <div key={index} className="border rounded-lg p-4 hover:shadow-md transition-shadow cursor-pointer"
                               onClick={() => setSelectedContract(contract)}>
                            <div className="flex justify-between items-start mb-3">
                              <div>
                                <h4 className="font-medium text-gray-900">{contract.title || contract.cropName}</h4>
                                <span className="text-sm text-gray-500">{contract.quantity} {contract.unit}</span>
                              </div>
                              <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                                contract.status === 'Active' ? 'bg-green-100 text-green-800' : 
                                contract.status === 'Completed' ? 'bg-blue-100 text-blue-800' : 
                                'bg-yellow-100 text-yellow-800'
                              }`}>
                                {contract.status}
                              </span>
                            </div>
                            <div className="space-y-2 text-sm text-gray-600 mb-4">
                              <p>Farmer: {contract.farmerId?.name || contract.farmerId?.companyName}</p>
                              <p>Price: ₹{contract.price} {contract.priceUnit}</p>
                              <p>Delivery: {new Date(contract.expectedDeliveryDate).toLocaleDateString()}</p>
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                              {contract.documentUrl && (
                                <a
                                  href={`${backendBase}${contract.documentUrl}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="btn-secondary w-full text-center"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  View Contract
                                </a>
                              )}
                              <button
                                type="button"
                                className="btn-primary w-full"
                                onClick={(e) => { e.stopPropagation(); handleDownloadBuyerContract(contract._id); }}
                              >
                                Download
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <TrendingUp className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                    <p className="text-gray-500">No contracts found.</p>
                    <p className="text-sm text-gray-400 mt-2">Contracts will appear here once you have accepted farmers and created agreements.</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Progress Tracking Tab */}
        {activeTab === 'progress' && (
          <div className="space-y-6">
            <div className="card">
              <div className="card-header">
                <h3 className="text-lg font-medium text-gray-900">Farmer Progress Tracking</h3>
              </div>
              <div className="card-body">
                {contracts.length > 0 ? (
                  <div className="space-y-4">
                    {selectedContract ? (
                      <div>
                        <div className="flex justify-between items-center mb-4">
                          <h4 className="text-lg font-medium text-gray-900">
                            Progress for: {selectedContract.cropName} ({selectedContract.quantity} {selectedContract.unit})
                          </h4>
                          <button
                            onClick={() => setSelectedContract(null)}
                            className="btn-outline text-sm"
                          >
                            ← Back to Contracts
                          </button>
                        </div>
                        <div className="text-sm text-gray-600 mb-4">
                          <p>Farmer: {selectedContract.farmerId?.name || selectedContract.farmerId?.companyName}</p>
                          <p>Farm Location: {selectedContract.farmerId?.farmDetails?.location || 'Not specified'}</p>
                          <p>Expected Delivery: {new Date(selectedContract.expectedDeliveryDate).toLocaleDateString()}</p>
                        </div>
                        {selectedContract.status === 'Active' ? (
                          <ProgressUpdates
                            contract={selectedContract}
                            userRole="buyer"
                            onUpdate={() => {
                              fetchContracts();
                              // Refresh the selected contract
                              axios.get(`/api/progress/contracts/${selectedContract._id}`)
                                .then(response => setSelectedContract(response.data.contract))
                                .catch(error => console.error('Error fetching contract:', error));
                            }}
                          />
                        ) : (
                          <div className="p-4 bg-yellow-50 text-yellow-700 rounded">
                            Contract is pending approval by both parties. Tracking will unlock once Active.
                            <div className="mt-3">
                              <button
                                onClick={async () => {
                                  try {
                                    await axios.post(`/api/contracts/${selectedContract._id}/approve`);
                                    toast.success('Approval submitted');
                                    const { data } = await axios.get(`/api/progress/contracts/${selectedContract._id}`);
                                    setSelectedContract(data.contract);
                                    fetchContracts();
                                  } catch (e) {
                                    toast.error(e.response?.data?.message || 'Failed to approve');
                                  }
                                }}
                                className="btn-primary text-sm"
                              >
                                Approve Contract
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {contracts.map((contract, index) => (
                          <div key={index} className="border rounded-lg p-4 hover:shadow-md transition-shadow cursor-pointer"
                               onClick={() => setSelectedContract(contract)}>
                            <div className="flex justify-between items-start mb-3">
                              <div>
                                <h4 className="font-medium text-gray-900">{contract.cropName}</h4>
                                <span className="text-sm text-gray-500">{contract.quantity} {contract.unit}</span>
                              </div>
                              <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                                contract.status === 'Active' ? 'bg-green-100 text-green-800' : 
                                contract.status === 'Completed' ? 'bg-blue-100 text-blue-800' : 
                                'bg-red-100 text-red-800'
                              }`}>
                                {contract.status}
                              </span>
                            </div>
                            <div className="space-y-2 text-sm text-gray-600 mb-4">
                              <p>Farmer: {contract.farmerId?.name || contract.farmerId?.companyName}</p>
                              <p>Farm Location: {contract.farmerId?.farmDetails?.location || 'Not specified'}</p>
                              <p>Price: ₹{contract.price} {contract.priceUnit}</p>
                              <p>Delivery: {new Date(contract.expectedDeliveryDate).toLocaleDateString()}</p>
                              <p>Progress: {contract.progressUpdates?.filter(p => p.status === 'Completed').length || 0} of {contract.progressUpdates?.length || 0} stages</p>
                            </div>
                            <button className="btn-primary w-full">
                              Track Progress
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <TrendingUp className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                    <p className="text-gray-500">No active contracts found.</p>
                    <p className="text-sm text-gray-400 mt-2">Contracts will appear here once you have accepted farmers and created agreements.</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Available Farmers Tab */}
        {activeTab === 'farmers' && (
          <div className="space-y-6">
            <div className="card">
              <div className="card-header">
                <h3 className="text-lg font-medium text-gray-900">Available Farmers</h3>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                  <input
                    type="text"
                    placeholder="Search farmers..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="form-input pl-10 w-64"
                  />
                </div>
              </div>
              <div className="card-body">
                {filteredFarmers.length > 0 ? (
                  <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {filteredFarmers.map((farmer, index) => {
                      const farmerEntity = farmer.farmerId || {};
                      return (
                      <div key={index} className="border rounded-lg p-4 hover:shadow-md transition-shadow">
                        <div className="flex justify-between items-start mb-3">
                          <div>
                            <h4 className="font-medium text-gray-900">{farmer.name || farmerEntity.name}</h4>
                            <span className="text-sm text-gray-500">{farmer.cropType || 'No crop specified'}</span>
                          </div>
                          <span className="px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800">Available</span>
                        </div>
                        <div className="space-y-2 text-sm text-gray-600 mb-4">
                          <p>Supply Capacity: {farmer.supplyCapacity || 'Not specified'}</p>
                          <p>Crop Quality: {farmer.cropQuality || 'Not specified'}</p>
                          <p>Pricing: {farmer.pricing || 'Negotiable'}</p>
                          <p>Experience: {farmer.experience || 'Not specified'}</p>
                          <p>Logistics/Storage: {farmer.logisticsStorage || 'Not specified'}</p>
                          <p><MapPin className="w-4 h-4 inline mr-1" /> {farmerEntity.farmDetails?.location || 'Location not provided'}</p>
                          <p>Phone: {farmerEntity.contactInfo?.phone || 'Not provided'}</p>
                          <p>Email: {farmerEntity.userId?.email || 'Not provided'}</p>
                        </div>
                        <div className="flex space-x-2">
                          <button
                            onClick={() => viewFarmerProfile(farmer)}
                            className="btn-outline flex-1"
                          >
                            <Eye className="w-4 h-4 mr-2" />
                            View Profile
                          </button>
                          <button
                            onClick={() => sendInterestToFarmer(farmer)}
                            className="btn-primary flex-1"
                          >
                            <Send className="w-4 h-4 mr-2" />
                            Send Interest
                          </button>
                        </div>
                      </div>
                    )})}
                  </div>
                ) : (
                  <p className="text-gray-500 text-center py-8">
                    {searchQuery ? 'No farmers found matching your search.' : 'No farmers available at the moment.'}
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Farmer Interests Tab */}
        {activeTab === 'interests' && (
          <div className="space-y-6">
            <div className="card">
              <div className="card-header">
                <h3 className="text-lg font-medium text-gray-900">Farmer Interests</h3>
              </div>
              <div className="card-body">
                {profile?.interestedFarmers?.length > 0 ? (
                  <div className="space-y-4">
                    {profile.interestedFarmers.map((interest, index) => (
                      <div key={index} className="border rounded-lg p-4">
                        <div className="flex justify-between items-start mb-3">
                          <div>
                            <h4 className="font-medium text-gray-900">
                              {interest.farmerId?.name || 'Unknown Farmer'}
                            </h4>
                            <p className="text-sm text-gray-600">
                              {interest.farmerId?.companyName && `Company: ${interest.farmerId.companyName}`}
                            </p>
                            <p className="text-sm text-gray-600">
                              Phone: {interest.farmerId?.contactInfo?.phone || 'Not provided'}
                            </p>
                          </div>
                          <div className="flex items-center space-x-2">
                            <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(interest.status)}`}>
                              {interest.status}
                            </span>
                            {getStatusIcon(interest.status)}
                          </div>
                        </div>
                        
                        {interest.farmerId?.farmDetails && (
                          <div className="text-sm text-gray-600 mb-3">
                            <p>Farm Size: {interest.farmerId.farmDetails.size} {interest.farmerId.farmDetails.unit}</p>
                            <p>Location: {interest.farmerId.farmDetails.location}</p>
                          </div>
                        )}

                        {interest.farmerId?.cropDetails && (
                          <div className="text-sm text-gray-600 mb-3">
                            <p>Available Crops: {interest.farmerId.cropDetails.map(crop => `${crop.name} (${crop.quantity} ${crop.unit})`).join(', ')}</p>
                          </div>
                        )}

                        {interest.status === 'pending' && (
                          <div className="flex space-x-2">
                            <button
                              onClick={() => updateFarmerInterest(interest.farmerId._id, 'accepted')}
                              className="btn-primary text-sm"
                            >
                              Accept
                            </button>
                            <button
                              onClick={() => updateFarmerInterest(interest.farmerId._id, 'rejected')}
                              className="btn-secondary text-sm"
                            >
                              Reject
                            </button>
                          </div>
                        )}
                        {interest.status === 'accepted' && (
                          <div className="mt-3">
                            <button
                              onClick={() => openCreateContract(interest.farmerId)}
                              className="btn-primary text-sm"
                            >
                              Create Contract
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-gray-500 text-center py-8">No farmers have shown interest yet.</p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Messages Tab */}
        {activeTab === 'messages' && (
          <div className="space-y-6">
            <div className="card">
              <div className="card-header">
                <h3 className="text-lg font-medium text-gray-900">Contract Messages</h3>
              </div>
              <div className="card-body">
                <div className="space-y-4">
                  {contracts.map((contract) => (
                    <div key={contract._id} className="border rounded-lg p-4">
                      <div className="flex justify-between items-center">
                        <div>
                          <h4 className="font-medium text-gray-900">
                            Contract with {contract.farmerId?.name || contract.farmerId?.companyName}
                          </h4>
                          <p className="text-sm text-gray-600">{contract.cropName} - {contract.quantity} {contract.unit}</p>
                        </div>
                        <button
                          onClick={() => {
                            setSelectedChatContract({
                              contractId: contract._id,
                              contractType: 'Contract',
                              otherParty: {
                                userId: contract.farmerId?.userId || contract.farmerId?._id,
                                role: 'farmer',
                                name: contract.farmerId?.name || contract.farmerId?.companyName
                              }
                            });
                            setShowChat(true);
                          }}
                          className="btn-primary text-sm"
                        >
                          <MessageCircle className="w-4 h-4 mr-2" />
                          Open Chat
                        </button>
                      </div>
                    </div>
                  ))}
                  
                  {contracts.length === 0 && (
                    <p className="text-gray-500 text-center py-8">No active contracts. Messages will appear here once you have contracts.</p>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Documents Tab */}
        {activeTab === 'documents' && (
          <div className="space-y-6">
            <div className="card">
              <div className="card-header">
                <h3 className="text-lg font-medium text-gray-900">Requirement Documents</h3>
              </div>
              <div className="card-body">
                <FileUpload
                  endpoint="/api/buyers/upload-docs"
                  onUploadSuccess={() => fetchProfile()}
                  acceptedTypes=".pdf,.doc,.docx"
                  fileType="documents"
                  fieldName="documents"
                />
                {profile?.requirementDocs?.length > 0 ? (
                  <div className="space-y-2 mt-4">
                    {profile.requirementDocs.map((doc, index) => (
                      <div key={index} className="flex items-center justify-between p-3 border rounded-lg">
                        <div className="flex items-center space-x-3">
                          <FileText className="w-5 h-5 text-gray-400" />
                          <span className="text-sm text-gray-900">{doc.originalName}</span>
                        </div>
                        <button 
                          onClick={() => deleteFile(doc.filename)}
                          className="text-red-600 hover:text-red-800"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-gray-500 text-center py-8">No requirement documents uploaded yet.</p>
                )}
              </div>
            </div>

            <div className="card">
              <div className="card-header">
                <h3 className="text-lg font-medium text-gray-900">Business Images</h3>
              </div>
              <div className="card-body">
                <FileUpload
                  endpoint="/api/buyers/upload-images"
                  onUploadSuccess={() => fetchProfile()}
                  acceptedTypes=".jpg,.jpeg,.png,.gif,.webp"
                  fileType="images"
                  fieldName="images"
                />
                {profile?.images?.length > 0 ? (
                  <div className="grid md:grid-cols-3 gap-4 mt-4">
                    {profile.images.map((image, index) => (
                      <div key={index} className="relative">
                        <img
                          src={image.path}
                          alt={image.originalName}
                          className="w-full h-32 object-cover rounded-lg"
                        />
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-gray-500 text-center py-8">No images uploaded yet.</p>
                )}
              </div>
            </div>
          </div>
        )}
      </main>
      </div>

      {/* Profile Detail Modal */}
      {showProfileDetail && selectedProfile && (
        <ProfileDetailView
          profile={selectedProfile}
          onClose={closeProfileDetail}
          type={selectedProfile.type}
        />
      )}

      {/* Create Contract Modal */}
      {isCreateContractOpen && selectedFarmerForContract && (
        <CreateContractModal
          isOpen={isCreateContractOpen}
          onClose={closeCreateContract}
          onSubmit={handleCreateContract}
          farmer={selectedFarmerForContract}
          userRole="buyer"
          currentUserProfile={profile}
          onContractCreated={() => { fetchContracts(); fetchProfile(); }}
        />
      )}

      {/* Notification Center */}
      <NotificationCenter
        isOpen={showNotifications}
        onClose={() => {
          setShowNotifications(false);
          fetchUnreadNotifications();
        }}
      />

      {/* Chat Modal */}
      {showChat && selectedChatContract && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-2xl h-[600px]">
            <Chat
              contractId={selectedChatContract.contractId}
              contractType={selectedChatContract.contractType}
              currentUser={{ userId: user._id || user.id, role: user.role }}
              otherParty={selectedChatContract.otherParty}
              onClose={() => {
                setShowChat(false);
                setSelectedChatContract(null);
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
};

export default BuyerDashboard;
