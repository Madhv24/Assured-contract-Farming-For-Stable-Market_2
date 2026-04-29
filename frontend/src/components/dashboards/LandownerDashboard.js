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
import CreateLandownerContractModal from '../common/CreateLandownerContractModal';
import LandownerProgressUpdates from '../common/LandownerProgressUpdates';
import NotificationCenter from '../common/NotificationCenter';
import Chat from '../common/Chat';

const LandownerDashboard = () => {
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
  const [landownerContracts, setLandownerContracts] = useState([]);
  const [showProfileDetail, setShowProfileDetail] = useState(false);
  const [selectedProfile, setSelectedProfile] = useState(null);
  const [isCreateLandownerContractOpen, setIsCreateLandownerContractOpen] = useState(false);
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
    fetchLandownerContracts();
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
      fetchLandownerContracts();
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
    socket.on('profileStatusChanged', (payload) => {
      if (payload.entity === 'farmer' && payload.isAvailable === false) {
        setAvailableFarmers(prev => prev.filter(f => f._id !== payload.id));
      }
    });
    return () => {
      socket.disconnect();
    };
  }, []);

  const fetchProfile = async () => {
    try {
      const response = await axios.get('/api/landowners/profile');
      setProfile(response.data.landowner);
      setFormData({
        name: response.data.landowner.name || '',
        contactInfo: response.data.landowner.contactInfo || {},
        landDetails: response.data.landowner.landDetails || {},
        availableCrops: response.data.landowner.availableCrops || []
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
      const response = await axios.get('/api/landowners/available-farmers');
      setAvailableFarmers(response.data.farmers);
    } catch (error) {
      console.error('Error fetching available farmers:', error);
    }
  };

  const fetchIncomingRequests = async () => {
    try {
      const res = await axios.get('/api/requests/incoming');
      setIncomingRequests(res.data.requests);
    } catch (e) {
      console.error('Error fetching incoming requests:', e);
    }
  };

  const fetchLandownerContracts = async () => {
    try {
      if (profile?._id) {
        const token = localStorage.getItem('token');
        if (!token) {
          console.error('No authentication token found');
          return;
        }

        const response = await axios.get(`/api/landowner-contracts/landowner/${profile._id}`, {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        });
        setLandownerContracts(response.data.contracts);
      }
    } catch (error) {
      console.error('Error fetching landowner contracts:', error);
    }
  };

  const sendInterestToFarmer = async (farmerProfile) => {
    try {
      const targetFarmerId = farmerProfile?.farmerId?._id || farmerProfile?.farmerId || farmerProfile?._id;
      await axios.post(`/api/requests/send`, { receiverRole: 'farmer', receiverProfileId: targetFarmerId });
      toast.success('Request sent to farmer successfully!');
      // Remove farmer from available list
      setAvailableFarmers(prev => prev.filter(f => f._id !== farmerProfile._id));
      fetchIncomingRequests();
    } catch (error) {
      console.error('Error sending interest:', error);
      toast.error(error.response?.data?.message || 'Failed to send interest');
    }
  };

  const acceptRequest = async (requestId) => {
    try {
      await axios.post('/api/requests/accept', { requestId });
      toast.success('Request accepted');
      await fetchProfile();
      await fetchIncomingRequests();
    } catch (e) {
      toast.error(e.response?.data?.message || 'Failed to accept');
    }
  };

  const rejectRequest = async (requestId) => {
    try {
      await axios.post('/api/requests/reject', { requestId });
      toast.success('Request rejected');
      await fetchIncomingRequests();
    } catch (e) {
      toast.error(e.response?.data?.message || 'Failed to reject');
    }
  };

  const openProfileDetail = (profile, type) => {
    setSelectedProfile({ ...profile, type });
    setShowProfileDetail(true);
  };

  const viewFarmerProfile = async (farmerProfile) => {
    try {
      const targetFarmerId = farmerProfile?.farmerId?._id || farmerProfile?.farmerId || farmerProfile?._id;
      const res = await axios.get(`/api/farmers/public/${targetFarmerId}?role=landowner`);
      const { farmer, landownerProfile } = res.data;

      const combinedProfile = {
        ...farmer,
        ...(landownerProfile || {}),
        contactInfo: farmer?.contactInfo || {},
        userId: farmer?.userId,
        farmDetails: farmer?.farmDetails,
        documents: landownerProfile?.documents || [],
        profileRole: landownerProfile ? 'landowner' : 'farmer'
      };

      openProfileDetail(combinedProfile, 'farmer');
    } catch (e) {
      toast.error('Failed to load farmer profile');
    }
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

  const handleCropChange = (index, value) => {
    const current = Array.isArray(formData.availableCrops) ? formData.availableCrops : [];
    const newCrops = [...current];
    newCrops[index] = value;
    setFormData(prev => ({
      ...prev,
      availableCrops: newCrops
    }));
  };

  const addCrop = () => {
    setFormData(prev => ({
      ...prev,
      availableCrops: [
        ...((Array.isArray(prev.availableCrops) ? prev.availableCrops : [])),
        ''
      ]
    }));
  };

  const removeCrop = (index) => {
    setFormData(prev => ({
      ...prev,
      availableCrops: (Array.isArray(prev.availableCrops) ? prev.availableCrops : []).filter((_, i) => i !== index)
    }));
  };

  const saveProfile = async () => {
    try {
      await axios.put('/api/landowners/profile', formData);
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
      await axios.put(`/api/landowners/farmer-interest/${farmerId}`, { status });
      await fetchProfile();
      toast.success(`Interest ${status} successfully!`);
    } catch (error) {
      console.error('Error updating interest:', error);
      toast.error('Failed to update interest status');
    }
  };

  const openCreateLandownerContract = (farmer) => {
    setSelectedFarmerForContract(farmer);
    setIsCreateLandownerContractOpen(true);
  };

  const closeCreateLandownerContract = () => {
    setIsCreateLandownerContractOpen(false);
    setSelectedFarmerForContract(null);
  };

  const handleCreateLandownerContract = async (contractData) => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        toast.error('Authentication required. Please login again.');
        return;
      }

      const response = await axios.post('/api/landowner-contracts/createContractWithUpload', {
        ...contractData,
        farmerId: selectedFarmerForContract._id,
        landownerId: profile._id
      }, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      toast.success('Landowner Contract created successfully!');
      setIsCreateLandownerContractOpen(false);
      setSelectedFarmerForContract(null);
      fetchLandownerContracts();
      await fetchProfile();
    } catch (error) {
      console.error('Error creating landowner contract:', error);
      toast.error(error.response?.data?.message || 'Failed to create landowner contract');
    }
  };

  const handleApproveLandownerContract = async (contractId) => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        toast.error('Authentication required. Please login again.');
        return;
      }

      await axios.post(`/api/landowner-contracts/${contractId}/approve`, {}, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      toast.success('Landowner contract approved successfully!');
      fetchLandownerContracts();
      await fetchProfile();
    } catch (error) {
      console.error('Error approving landowner contract:', error);
      toast.error(error.response?.data?.message || 'Failed to approve landowner contract');
    }
  };

  const handleDownloadLandownerContract = async (contractId) => {
    try {
      const res = await axios.get(`/api/landowner-contracts/${contractId}/download`, { responseType: 'blob' });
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

  const deleteFile = async (fileType, filename) => {
    try {
      await axios.delete(`/api/landowners/files/${fileType}/${filename}`);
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
    { id: 'farmers', label: 'Interested Farmers', icon: <Users className="w-5 h-5" /> },
    { id: 'landowner-contracts', label: 'My Contracts', icon: <FileText className="w-5 h-5" /> },
    { id: 'landowner-progress', label: 'Progress Updates', icon: <TrendingUp className="w-5 h-5" /> },
    { id: 'availableFarmers', label: 'Available Farmers', icon: <Users className="w-5 h-5" /> },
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
              <span className="text-xl font-bold text-gray-900">Landowner Dashboard</span>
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
            <div className="grid md:grid-cols-3 gap-6">
              <div className="card">
                <div className="card-body text-center">
                  <Users className="w-12 h-12 text-primary-600 mx-auto mb-2" />
                  <h3 className="text-2xl font-bold text-gray-900">
                    {profile?.interestedFarmers?.length || 0}
                  </h3>
                  <p className="text-gray-600">Interested Farmers</p>
                </div>
              </div>
              
              <div className="card">
                <div className="card-body text-center">
                  <Crop className="w-12 h-12 text-primary-600 mx-auto mb-2" />
                  <h3 className="text-2xl font-bold text-gray-900">
                    {profile?.availableCrops?.length || 0}
                  </h3>
                  <p className="text-gray-600">Available Crops</p>
                </div>
              </div>
              
              <div className="card">
                <div className="card-body text-center">
                  <MapPin className="w-12 h-12 text-primary-600 mx-auto mb-2" />
                  <h3 className="text-2xl font-bold text-gray-900">
                    {profile?.landDetails?.size || 0} {profile?.landDetails?.unit || 'acres'}
                  </h3>
                  <p className="text-gray-600">Total Land Size</p>
                </div>
              </div>
            </div>

            <div className="card">
              <div className="card-header">
                <h3 className="text-lg font-medium text-gray-900">Land Information</h3>
              </div>
              <div className="card-body">
                <div className="grid md:grid-cols-2 gap-6">
                  <div>
                    <h4 className="font-medium text-gray-900 mb-2">Location Details</h4>
                    <p className="text-gray-600">Area: {profile?.landDetails?.area || 'Not specified'}</p>
                    <p className="text-gray-600">Location: {profile?.landDetails?.location || 'Not specified'}</p>
                    <p className="text-gray-600">Soil Type: {profile?.landDetails?.soilType || 'Not specified'}</p>
                  </div>
                  <div>
                    <h4 className="font-medium text-gray-900 mb-2">Climate & Crops</h4>
                    <p className="text-gray-600">Climate: {profile?.landDetails?.climaticConditions || 'Not specified'}</p>
                    <p className="text-gray-600">Available Crops: {profile?.availableCrops?.join(', ') || 'None specified'}</p>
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
                    <label className="form-label">Phone</label>
                    <input
                      type="text"
                      value={formData.contactInfo?.phone || ''}
                      onChange={(e) => handleInputChange('contactInfo.phone', e.target.value)}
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
                  <div>
                    <label className="form-label">Pincode</label>
                    <input
                      type="text"
                      value={formData.contactInfo?.pincode || ''}
                      onChange={(e) => handleInputChange('contactInfo.pincode', e.target.value)}
                      disabled={!editMode}
                      className="form-input disabled:bg-gray-50"
                    />
                  </div>
                </div>
              </div>

              {/* Land Details */}
              <div>
                <h4 className="font-medium text-gray-900 mb-3">Land Details</h4>
                <div className="grid md:grid-cols-3 gap-4">
                  <div>
                    <label className="form-label">Land Size</label>
                    <input
                      type="number"
                      value={formData.landDetails?.size || ''}
                      onChange={(e) => handleInputChange('landDetails.size', e.target.value)}
                      disabled={!editMode}
                      className="form-input disabled:bg-gray-50"
                    />
                  </div>
                  <div>
                    <label className="form-label">Unit</label>
                    <select
                      value={formData.landDetails?.unit || 'acres'}
                      onChange={(e) => handleInputChange('landDetails.unit', e.target.value)}
                      disabled={!editMode}
                      className="form-input disabled:bg-gray-50"
                    >
                      <option value="acres">Acres</option>
                      <option value="hectares">Hectares</option>
                      <option value="sqft">Square Feet</option>
                    </select>
                  </div>
                  <div>
                    <label className="form-label">Location</label>
                    <input
                      type="text"
                      value={formData.landDetails?.location || ''}
                      onChange={(e) => handleInputChange('landDetails.location', e.target.value)}
                      disabled={!editMode}
                      className="form-input disabled:bg-gray-50"
                    />
                  </div>
                  <div>
                    <label className="form-label">Area</label>
                    <input
                      type="text"
                      value={formData.landDetails?.area || ''}
                      onChange={(e) => handleInputChange('landDetails.area', e.target.value)}
                      disabled={!editMode}
                      className="form-input disabled:bg-gray-50"
                    />
                  </div>
                  <div>
                    <label className="form-label">Soil Type</label>
                    <input
                      type="text"
                      value={formData.landDetails?.soilType || ''}
                      onChange={(e) => handleInputChange('landDetails.soilType', e.target.value)}
                      disabled={!editMode}
                      className="form-input disabled:bg-gray-50"
                    />
                  </div>
                  <div>
                    <label className="form-label">Climate</label>
                    <input
                      type="text"
                      value={formData.landDetails?.climaticConditions || ''}
                      onChange={(e) => handleInputChange('landDetails.climaticConditions', e.target.value)}
                      disabled={!editMode}
                      className="form-input disabled:bg-gray-50"
                    />
                  </div>
                </div>
              </div>

              {/* Available Crops */}
              <div>
                <h4 className="font-medium text-gray-900 mb-3">Available Crops</h4>
                <div className="space-y-2">
                  {formData.availableCrops?.map((crop, index) => (
                    <div key={index} className="flex items-center space-x-2">
                      <input
                        type="text"
                        value={crop}
                        onChange={(e) => handleCropChange(index, e.target.value)}
                        disabled={!editMode}
                        className="form-input flex-1 disabled:bg-gray-50"
                        placeholder="Enter crop name"
                      />
                      {editMode && (
                        <button
                          onClick={() => removeCrop(index)}
                          className="p-2 text-red-600 hover:text-red-800"
                        >
                          <Trash2 className="w-4 h-4" />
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
                      Add Land
                    </button>
                  )}
                </div>
              </div>

              {/* Documents & Media */}
              <div className="border-t pt-6 space-y-6">
                <div>
                  <h4 className="font-medium text-gray-900 mb-3">Land / Ownership Documents</h4>
                  <FileUpload
                    title="Upload Documents"
                    description="Upload ownership proof, soil reports, IDs"
                    endpoint="/api/landowners/upload-contracts"
                    acceptedTypes=".pdf,.doc,.docx,.jpg,.jpeg,.png"
                    fieldName="contracts"
                    inputId="landowner-contracts-upload"
                    onUploadSuccess={() => fetchProfile()}
                  />
                  <div className="mt-4 space-y-2">
                    {profile?.contractPapers?.length ? (
                      profile.contractPapers.map((doc, idx) => (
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
                              onClick={() => deleteFile('contractPapers', doc.filename)}
                              className="text-red-600 hover:text-red-800"
                            >
                              Remove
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
                  <h4 className="font-medium text-gray-900 mb-3">Land Images</h4>
                  <FileUpload
                    title="Upload Land Images"
                    description="Upload images showcasing your land"
                    endpoint="/api/landowners/upload-images"
                    acceptedTypes=".jpg,.jpeg,.png,.gif,.webp"
                    fieldName="images"
                    inputId="landowner-images-upload"
                    onUploadSuccess={() => fetchProfile()}
                  />
                  <div className="mt-4 grid md:grid-cols-3 gap-4">
                    {profile?.landImages?.length ? (
                      profile.landImages.map((img, idx) => (
                        <div key={idx} className="relative group">
                          <img
                            src={`${backendBase}${img.path}`}
                            alt={img.originalName}
                            className="w-full h-32 object-cover rounded-lg"
                          />
                          <div className="absolute inset-0 rounded-lg bg-black/0 group-hover:bg-black/40 transition flex items-center justify-center space-x-3 opacity-0 group-hover:opacity-100">
                            <a
                              href={`${backendBase}${img.path}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-3 py-1 text-xs bg-white rounded text-gray-800"
                            >
                              View
                            </a>
                            <button
                              onClick={() => deleteFile('landImages', img.filename)}
                              className="px-3 py-1 text-xs bg-red-600 text-white rounded"
                            >
                              Delete
                            </button>
                          </div>
                        </div>
                      ))
                    ) : (
                      <p className="text-sm text-gray-500 md:col-span-3">No land images uploaded yet.</p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Interested Farmers Tab */}
        {activeTab === 'farmers' && (
          <div className="space-y-6">
            <div className="card">
              <div className="card-header">
                <h3 className="text-lg font-medium text-gray-900">Interested Farmers</h3>
              </div>
              <div className="card-body">
                {profile?.interestedFarmers && profile.interestedFarmers.length > 0 ? (
                  <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {profile.interestedFarmers.map((interest, index) => (
                      <div key={index} className="border rounded-lg p-4">
                        <div className="flex justify-between items-start mb-3">
                          <div>
                            <h4 className="font-medium text-gray-900">{interest.farmerId?.name || interest.farmerId?.companyName}</h4>
                            <span className="text-sm text-gray-500">{interest.farmerId?.farmDetails?.cropType || 'No crop specified'}</span>
                          </div>
                          <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                            interest.status === 'accepted' ? 'bg-green-100 text-green-800' : 
                            interest.status === 'rejected' ? 'bg-red-100 text-red-800' : 
                            'bg-yellow-100 text-yellow-800'
                          }`}>
                              {interest.status}
                            </span>
                          </div>
                        <div className="space-y-2 text-sm text-gray-600 mb-4">
                          <p>Farm Size: {interest.farmerId?.farmDetails?.size || 'N/A'} {interest.farmerId?.farmDetails?.unit || 'acres'}</p>
                          <p>Experience: {interest.farmerId?.farmDetails?.experience || 'N/A'} years</p>
                          <p>Interest Date: {new Date(interest.interestDate).toLocaleDateString()}</p>
                        </div>
                        {interest.status === 'pending' && (
                          <div className="flex space-x-2">
                            <button
                              onClick={() => updateFarmerInterest(interest.farmerId._id, 'accepted')}
                              className="btn-primary text-sm flex-1"
                            >
                              Accept
                            </button>
                            <button
                              onClick={() => updateFarmerInterest(interest.farmerId._id, 'rejected')}
                              className="btn-outline text-sm flex-1"
                            >
                              Reject
                            </button>
                          </div>
                        )}
                        {interest.status === 'accepted' && (
                          <div className="mt-3">
                            <button
                              onClick={() => openCreateLandownerContract(interest.farmerId)}
                              className="btn-primary text-sm"
                            >
                              Create Contract with Farmer
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <Users className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                    <p className="text-gray-500">No interested farmers yet.</p>
                    <p className="text-sm text-gray-400 mt-2">Farmers will appear here once they show interest in your land.</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Landowner Contracts Tab */}
        {activeTab === 'landowner-contracts' && (
          <div className="space-y-6">
            <div className="card">
              <div className="card-header">
                <h3 className="text-lg font-medium text-gray-900">My Contracts with Farmers</h3>
              </div>
              <div className="card-body">
                {landownerContracts.length > 0 ? (
                  <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {landownerContracts.map((contract, index) => (
                      <div key={index} className="border rounded-lg p-4 hover:shadow-md transition-shadow">
                        <div className="flex justify-between items-start mb-3">
                          <div>
                            <h4 className="font-medium text-gray-900">{contract.title}</h4>
                            <span className="text-sm text-gray-500">{contract.landDetails?.size} {contract.landDetails?.unit}</span>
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
                          <p>Location: {contract.landDetails?.location}</p>
                          <p>Duration: {contract.contractTerms?.duration} months</p>
                          <p>Rent: ₹{contract.contractTerms?.rentAmount} {contract.contractTerms?.rentUnit}</p>
                        </div>
                        <div className="flex space-x-2">
                          {contract.status === 'Pending' && !contract.landownerApproved && (
                            <button
                              onClick={() => handleApproveLandownerContract(contract._id)}
                              className="btn-primary text-sm flex-1"
                            >
                              Approve Contract
                            </button>
                          )}
                          {contract?.contractFile?.path && (
                            <a
                              href={`${backendBase}${contract.contractFile.path}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="btn-secondary text-sm flex-1 text-center"
                            >
                              View Contract
                            </a>
                          )}
                          <button
                            type="button"
                            className="btn-outline text-sm flex-1"
                            onClick={() => handleDownloadLandownerContract(contract._id)}
                          >
                            Download
                          </button>
                          {contract.status === 'Active' && (
                            <button
                              onClick={() => setActiveTab('landowner-progress')}
                              className="btn-outline text-sm flex-1"
                            >
                              View Progress
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <FileText className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                    <p className="text-gray-500">No contracts found.</p>
                    <p className="text-sm text-gray-400 mt-2">Contracts will appear here once you have accepted farmers and created agreements.</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Landowner Progress Updates Tab */}
        {activeTab === 'landowner-progress' && (
          <div className="space-y-6">
            <div className="card">
              <div className="card-header">
                <h3 className="text-lg font-medium text-gray-900">Progress Updates from Farmers</h3>
              </div>
              <div className="card-body">
                {landownerContracts.length > 0 ? (
                  <div className="space-y-6">
                    {landownerContracts.map((contract, index) => (
                      <div key={index} className="border rounded-lg p-4">
                        <div className="flex justify-between items-center mb-4">
                          <h4 className="text-lg font-medium text-gray-900">
                            Contract: {contract.title}
                          </h4>
                          <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                            contract.status === 'Active' ? 'bg-green-100 text-green-800' : 
                            contract.status === 'Completed' ? 'bg-blue-100 text-blue-800' : 
                            'bg-yellow-100 text-yellow-800'
                          }`}>
                            {contract.status}
                          </span>
                        </div>
                        <div className="text-sm text-gray-600 mb-4">
                          <p>Farmer: {contract.farmerId?.name || contract.farmerId?.companyName}</p>
                          <p>Land: {contract.landDetails?.size} {contract.landDetails?.unit} at {contract.landDetails?.location}</p>
                          <p>Duration: {contract.contractTerms?.duration} months</p>
                          <p>Rent: ₹{contract.contractTerms?.rentAmount} {contract.contractTerms?.rentUnit}</p>
                        </div>
                        {contract.status === 'Active' && (
                          <LandownerProgressUpdates
                            contract={contract}
                            userRole="landowner"
                            onUpdate={() => fetchLandownerContracts()}
                          />
                        )}
                        {contract.status === 'Pending' && (
                          <div className="p-4 bg-yellow-50 text-yellow-700 rounded">
                            Contract is pending approval. Progress updates will be available once the contract is active.
                          </div>
                        )}
                        {contract.status === 'Completed' && (
                          <div className="p-4 bg-blue-50 text-blue-700 rounded">
                            Contract is completed. All progress updates are final.
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <TrendingUp className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                    <p className="text-gray-500">No landowner contracts found.</p>
                    <p className="text-sm text-gray-400 mt-2">Go to the My Contracts tab to view your contracts.</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Documents Tab */}
        {activeTab === 'documents' && (
          <div className="space-y-6">
            {/* Contract Papers */}
            <div className="card">
              <div className="card-header">
                <h3 className="text-lg font-medium text-gray-900">Contract Papers</h3>
              </div>
              <div className="card-body">
                <FileUpload
                  endpoint="/api/landowners/upload-contracts"
                  onUploadSuccess={() => fetchProfile()}
                  acceptedTypes=".pdf,.doc,.docx"
                  fileType="contracts"
                  fieldName="contracts"
                />
                {profile?.contractPapers?.length > 0 ? (
                  <div className="space-y-2 mt-4">
                    {profile.contractPapers.map((doc, index) => (
                      <div key={index} className="flex items-center justify-between p-3 border rounded-lg">
                        <div className="flex items-center space-x-3">
                          <FileText className="w-5 h-5 text-gray-400" />
                          <span className="text-sm text-gray-900">{doc.originalName}</span>
                        </div>
                        <button 
                          onClick={() => deleteFile('contractPapers', doc.filename)}
                          className="text-red-600 hover:text-red-800"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-gray-500 text-center py-8">No contract papers uploaded yet.</p>
                )}
              </div>
            </div>

            {/* Land Images */}
            <div className="card">
              <div className="card-header">
                <h3 className="text-lg font-medium text-gray-900">Land Images</h3>
              </div>
              <div className="card-body">
                <FileUpload
                  endpoint="/api/landowners/upload-images"
                  onUploadSuccess={() => fetchProfile()}
                  acceptedTypes=".jpg,.jpeg,.png,.gif,.webp"
                  fileType="images"
                  fieldName="images"
                />
                {profile?.landImages?.length > 0 ? (
                  <div className="grid md:grid-cols-3 gap-4 mt-4">
                    {profile.landImages.map((image, index) => (
                      <div key={index} className="relative">
                        <img
                          src={image.path}
                          alt={image.originalName}
                          className="w-full h-32 object-cover rounded-lg"
                        />
                        <button 
                          onClick={() => deleteFile('landImages', image.filename)}
                          className="absolute top-2 right-2 p-1 bg-red-600 text-white rounded-full hover:bg-red-700"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-gray-500 text-center py-8">No land images uploaded yet.</p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Available Farmers Tab */}
        {activeTab === 'availableFarmers' && (
          <div className="space-y-6">
            <div className="card">
              <div className="card-header">
                <h3 className="text-lg font-medium text-gray-900">Available Farmers</h3>
              </div>
              <div className="card-body">
                {availableFarmers.length > 0 ? (
                  <div className="space-y-4">
                    {availableFarmers.map((farmer) => {
                      const farmerEntity = farmer.farmerId || {};
                      const displayName = farmer.name || farmerEntity.name || 'Unknown Farmer';
                      const contactInfo = farmerEntity.contactInfo || {};
                      return (
                      <div key={farmer._id} className="border rounded-lg p-4">
                        <div className="flex justify-between items-start mb-3">
                          <div>
                            <h4 className="font-medium text-gray-900">
                              {displayName}
                            </h4>
                            <p className="text-sm text-gray-600">
                              {farmer.primaryCrop && `Crop Focus: ${farmer.primaryCrop}`}
                            </p>
                            <p className="text-sm text-gray-600">Phone: {contactInfo.phone || 'Not provided'}</p>
                            <p className="text-sm text-gray-600">Email: {farmerEntity.userId?.email || 'Not provided'}</p>
                          </div>
                          <div className="flex items-center space-x-2">
                            <button
                              onClick={() => sendInterestToFarmer(farmer)}
                              className="btn-primary text-sm"
                            >
                              <Send className="w-4 h-4 mr-1" />
                              Send Request
                            </button>
                            <button
                              onClick={() => viewFarmerProfile(farmer)}
                              className="btn-secondary text-sm"
                            >
                              <Eye className="w-4 h-4 mr-1" />
                              View Profile
                            </button>
                          </div>
                        </div>
                        
                        {(farmerEntity.farmDetails || farmer.landCapacity) && (
                          <div className="text-sm text-gray-600 mb-3">
                            {farmer.landCapacity && (
                              <p>Available Land: {farmer.landCapacity.size} {farmer.landCapacity.unit}</p>
                            )}
                            {farmerEntity.farmDetails && (
                              <>
                                <p>Farm Size: {farmerEntity.farmDetails.size} {farmerEntity.farmDetails.unit}</p>
                                <p>Location: {farmerEntity.farmDetails.location}</p>
                              </>
                            )}
                          </div>
                        )}
                      </div>
                    )})}
                  </div>
                ) : (
                  <p className="text-gray-500 text-center py-8">No farmers available for your land yet.</p>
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
                  {landownerContracts.map((contract) => (
                    <div key={contract._id} className="border rounded-lg p-4">
                      <div className="flex justify-between items-center">
                        <div>
                          <h4 className="font-medium text-gray-900">
                            Contract with {contract.farmerId?.name || contract.farmerId?.companyName}
                          </h4>
                          <p className="text-sm text-gray-600">{contract.title}</p>
                        </div>
                        <button
                          onClick={() => {
                            setSelectedChatContract({
                              contractId: contract._id,
                              contractType: 'LandownerContract',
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
                  
                  {landownerContracts.length === 0 && (
                    <p className="text-gray-500 text-center py-8">No active contracts. Messages will appear here once you have contracts.</p>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Requests Tab */}
        {activeTab === 'requests' && (
          <div className="space-y-6">
            <div className="card">
              <div className="card-header">
                <h3 className="text-lg font-medium text-gray-900">Incoming Requests</h3>
              </div>
              <div className="card-body">
                {incomingRequests.length > 0 ? (
                  <div className="space-y-4">
                  {incomingRequests.map((req) => {
                    const displayRole = req.displayRole || req.senderRole;
                    const profileDetails = req.displayProfile || req.senderProfile;
                    const statusText = req.statusText || req.status;
                    const actionLabel = req.actionLabel || 'Accept';
                    const rejectLabel = req.actionRequired === 'sender_confirm' ? 'Decline' : 'Reject';
                    const showActions = Boolean(req.actionRequired);

                    return (
                      <div key={req._id} className="border rounded-lg p-4">
                        <div className="flex justify-between items-start mb-3">
                          <div>
                            <h4 className="font-medium text-gray-900 capitalize">
                              From {displayRole}
                            </h4>
                            <p className="text-sm text-gray-600">Status: {statusText}</p>
                          </div>
                          {showActions && (
                            <div className="flex space-x-2">
                              <button onClick={() => acceptRequest(req._id)} className="btn-primary text-sm">
                                {actionLabel}
                              </button>
                              <button onClick={() => rejectRequest(req._id)} className="btn-secondary text-sm">
                                {rejectLabel}
                              </button>
                            </div>
                          )}
                        </div>
                        {profileDetails && (
                          <div className="text-sm text-gray-600">
                            <p>Name: {profileDetails.name || profileDetails.companyName || 'N/A'}</p>
                            <p>Phone: {profileDetails.contactInfo?.phone || 'N/A'}</p>
                          </div>
                        )}
                      </div>
                    );
                  })}
                  </div>
                ) : (
                  <p className="text-gray-500 text-center py-8">No incoming requests.</p>
                )}
              </div>
            </div>
          </div>
        )}
      </main>
      </div>

      {showProfileDetail && selectedProfile && (
        <ProfileDetailView
          profile={selectedProfile}
          onClose={closeProfileDetail}
          type={selectedProfile.type}
        />
      )}

      {/* Create Landowner Contract Modal */}
      {isCreateLandownerContractOpen && selectedFarmerForContract && (
        <CreateLandownerContractModal
          isOpen={isCreateLandownerContractOpen}
          onClose={closeCreateLandownerContract}
          landowner={selectedFarmerForContract}
          userRole="landowner"
          currentUserProfile={profile}
          onContractCreated={() => { fetchLandownerContracts(); fetchProfile(); }}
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

export default LandownerDashboard;
