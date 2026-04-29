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
  Building2,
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
import CreateLandownerContractModal from '../common/CreateLandownerContractModal';
import LandownerProgressUpdates from '../common/LandownerProgressUpdates';
import NotificationCenter from '../common/NotificationCenter';
import Chat from '../common/Chat';

const FarmerDashboard = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [profile, setProfile] = useState(null);
  const [landownerProfile, setLandownerProfile] = useState(null);
  const [buyerProfile, setBuyerProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('overview');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [formData, setFormData] = useState({});
  const [landownerForm, setLandownerForm] = useState({});
  const [buyerForm, setBuyerForm] = useState({});
  const [landownerEditMode, setLandownerEditMode] = useState(false);
  const [buyerEditMode, setBuyerEditMode] = useState(false);
  const [availableBuyers, setAvailableBuyers] = useState([]);
  const [incomingRequests, setIncomingRequests] = useState([]);
  const [showProfileDetail, setShowProfileDetail] = useState(false);
  const [selectedProfile, setSelectedProfile] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [availableLands, setAvailableLands] = useState([]);
  const [contracts, setContracts] = useState([]);
  const [landownerContracts, setLandownerContracts] = useState([]);
  const [selectedContract, setSelectedContract] = useState(null);
  const [isCreateContractOpen, setIsCreateContractOpen] = useState(false);
  const [selectedBuyerForContract, setSelectedBuyerForContract] = useState(null);
  const [isCreateLandownerContractOpen, setIsCreateLandownerContractOpen] = useState(false);
  const [selectedLandownerForContract, setSelectedLandownerForContract] = useState(null);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [selectedChatContract, setSelectedChatContract] = useState(null);
  const [unreadNotifications, setUnreadNotifications] = useState(0);

  const backendBase = process.env.REACT_APP_API_BASE || (window.location.port === '3000' || window.location.port === '3001' ? 'http://localhost:5000' : '');

  useEffect(() => {
    fetchProfile();
    fetchAvailableLands();
    fetchAvailableBuyers();
    fetchIncomingRequests();
    fetchContracts();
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
      if (payload.entity === 'buyer' && payload.isAvailable === false) {
        // Remove accepted buyer from available and interested lists
        setAvailableBuyers(prev => prev.filter(b => b._id !== payload.id));
        setProfile(prev => ({
          ...prev,
          interestedBuyers: (prev?.interestedBuyers || []).filter(i => i.buyerId?._id !== payload.id)
        }));
      }
    });
    socket.on('contractCreated', () => {
      fetchContracts();
    });
    socket.on('buyerInterest', () => {
      fetchProfile();
    });
    return () => {
      socket.disconnect();
    };
  }, []);

  const fetchProfile = async () => {
    try {
      const response = await axios.get('/api/farmers/profile');
      setProfile(response.data.farmer);
      setLandownerProfile(response.data.landownerProfile);
      setBuyerProfile(response.data.buyerProfile);
      setFormData({
        name: response.data.farmer.name || '',
        companyName: response.data.farmer.companyName || '',
        contactInfo: response.data.farmer.contactInfo || {},
        farmDetails: response.data.farmer.farmDetails || {},
        cropDetails: response.data.farmer.cropDetails || [],
        climateSuitability: response.data.farmer.climateSuitability || '',
        resourceAvailability: response.data.farmer.resourceAvailability || ''
      });
      setLandownerForm({
        name: response.data.landownerProfile?.name || response.data.farmer.name || '',
        experience: response.data.landownerProfile?.experience || '',
        primaryCrop: response.data.landownerProfile?.primaryCrop || '',
        landCapacity: response.data.landownerProfile?.landCapacity || { size: 0, unit: 'acres' },
        workCapacity: response.data.landownerProfile?.workCapacity || '',
        toolsMachinery: (response.data.landownerProfile?.toolsMachinery || []).join(', '),
        availabilityDuration: response.data.landownerProfile?.availabilityDuration || '',
        notes: response.data.landownerProfile?.notes || ''
      });
      setBuyerForm({
        name: response.data.buyerProfile?.name || response.data.farmer.name || '',
        supplyCapacity: response.data.buyerProfile?.supplyCapacity || '',
        cropQuality: response.data.buyerProfile?.cropQuality || '',
        cropType: response.data.buyerProfile?.cropType || '',
        pricing: response.data.buyerProfile?.pricing || '',
        experience: response.data.buyerProfile?.experience || '',
        logisticsStorage: response.data.buyerProfile?.logisticsStorage || '',
        notes: response.data.buyerProfile?.notes || ''
      });
    } catch (error) {
      console.error('Error fetching profile:', error);
      toast.error('Failed to fetch profile');
    } finally {
      setLoading(false);
    }
  };

  const fetchAvailableBuyers = async () => {
    try {
      const response = await axios.get('/api/buyers/all-buyers');
      setAvailableBuyers(response.data.buyers);
    } catch (error) {
      console.error('Error fetching available buyers:', error);
    }
  };

  const fetchIncomingRequests = async () => {
    try {
      const res = await axios.get('/api/requests/incoming');
      setIncomingRequests(res.data.requests || []);
    } catch (e) {
      // noop
    }
  };

  const fetchAvailableLands = async () => {
    try {
      const response = await axios.get('/api/landowners/available-lands');
      setAvailableLands(response.data.lands);
    } catch (error) {
      console.error('Error fetching available lands:', error);
    }
  };

  const fetchContracts = async () => {
    try {
      const response = await axios.get('/api/progress/contracts');
      setContracts(response.data.contracts);
    } catch (error) {
      console.error('Error fetching contracts:', error);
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

        const response = await axios.get(`/api/landowner-contracts/farmer/${profile._id}`, {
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

  const openCreateContract = (buyer) => {
    setSelectedBuyerForContract(buyer);
    setIsCreateContractOpen(true);
  };

  const openCreateLandownerContract = (landowner) => {
    setSelectedLandownerForContract(landowner);
    setIsCreateLandownerContractOpen(true);
  };

  const closeCreateContract = () => {
    setIsCreateContractOpen(false);
    setSelectedBuyerForContract(null);
  };

  const closeCreateLandownerContract = () => {
    setIsCreateLandownerContractOpen(false);
    setSelectedLandownerForContract(null);
  };

  const handleCreateContract = async (contractData) => {
    try {
      const response = await axios.post('/api/contracts/createContractWithUpload', {
        ...contractData,
        farmerId: profile._id,
        buyerId: selectedBuyerForContract._id
      });
      toast.success('Contract created successfully!');
      setIsCreateContractOpen(false);
      setSelectedBuyerForContract(null);
      fetchContracts();
    } catch (error) {
      console.error('Error creating contract:', error);
      toast.error(error.response?.data?.message || 'Failed to create contract');
    }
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
        farmerId: profile._id,
        landownerId: selectedLandownerForContract._id
      }, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      toast.success('Landowner Contract created successfully!');
      setIsCreateLandownerContractOpen(false);
      setSelectedLandownerForContract(null);
      fetchLandownerContracts();
      await fetchProfile();
    } catch (error) {
      console.error('Error creating landowner contract:', error);
      toast.error(error.response?.data?.message || 'Failed to create landowner contract');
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



  const sendInterestToBuyer = async (buyerId) => {
    try {
      await axios.post(`/api/farmers/interest-in-buyer/${buyerId}`);
      toast.success('Interest sent to buyer successfully!');
      // Remove buyer from available list
      setAvailableBuyers(prev => prev.filter(b => b._id !== buyerId));
      // Refresh profile to update interested buyers list
      await fetchProfile();
    } catch (error) {
      console.error('Error sending interest:', error);
      toast.error(error.response?.data?.message || 'Failed to send interest');
    }
  };

  const showInterestInLand = async (landId) => {
    try {
      await axios.post(`/api/farmers/interest-in-land/${landId}`);
      toast.success('Interest registered successfully!');
      // Remove land from available list
      setAvailableLands(prev => prev.filter(l => l._id !== landId));
      // Refresh profile to update interested landowners list
      await fetchProfile();
    } catch (error) {
      console.error('Error showing interest:', error);
      toast.error(error.response?.data?.message || 'Failed to register interest');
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

  const handleLandownerInputChange = (field, value) => {
    if (field.startsWith('landCapacity.')) {
      const key = field.split('.')[1];
      setLandownerForm(prev => ({
        ...prev,
        landCapacity: {
          ...prev.landCapacity,
          [key]: value
        }
      }));
      return;
    }
    setLandownerForm(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const handleBuyerInputChange = (field, value) => {
    setBuyerForm(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const saveLandownerProfile = async () => {
    try {
      await axios.put('/api/farmers/profile/landowner', {
        ...landownerForm,
        toolsMachinery: (landownerForm.toolsMachinery || '')
          .split(',')
          .map(item => item.trim())
          .filter(Boolean)
      });
      toast.success('Landowner profile updated!');
      setLandownerEditMode(false);
      fetchProfile();
    } catch (error) {
      console.error('Failed to update landowner profile', error);
      toast.error(error.response?.data?.message || 'Failed to update landowner profile');
    }
  };

  const saveBuyerProfile = async () => {
    try {
      await axios.put('/api/farmers/profile/buyer', buyerForm);
      toast.success('Buyer profile updated!');
      setBuyerEditMode(false);
      fetchProfile();
    } catch (error) {
      console.error('Failed to update buyer profile', error);
      toast.error(error.response?.data?.message || 'Failed to update buyer profile');
    }
  };

  const handleCropChange = (index, field, value) => {
    const currentCrops = Array.isArray(formData.cropDetails) ? formData.cropDetails : [];
    const newCrops = [...currentCrops];
    newCrops[index] = { ...(newCrops[index] || {}), [field]: value };
    setFormData(prev => ({
      ...prev,
      cropDetails: newCrops
    }));
  };

  const addCrop = () => {
    setFormData(prev => ({
      ...prev,
      cropDetails: [
        ...((Array.isArray(prev.cropDetails) ? prev.cropDetails : [])),
        {
          name: '',
          quantity: '',
          unit: 'kg',
          season: '',
          isAvailable: true
        }
      ]
    }));
  };

  const removeCrop = (index) => {
    setFormData(prev => ({
      ...prev,
      cropDetails: (Array.isArray(prev.cropDetails) ? prev.cropDetails : []).filter((_, i) => i !== index)
    }));
  };

  const saveProfile = async () => {
    try {
      await axios.put('/api/farmers/profile', formData);
      await fetchProfile();
      setEditMode(false);
      toast.success('Profile updated successfully!');
    } catch (error) {
      console.error('Error updating profile:', error);
      toast.error('Failed to update profile');
    }
  };

  const updateBuyerInterest = async (buyerId, status) => {
    try {
      await axios.put(`/api/farmers/buyer-interest/${buyerId}`, { status });
      await fetchProfile();
      toast.success(`Interest ${status} successfully!`);
    } catch (error) {
      console.error('Error updating interest:', error);
      toast.error('Failed to update interest status');
    }
  };

  const updateLandownerInterest = async (landownerId, status) => {
    try {
      await axios.put(`/api/farmers/land-interest/${landownerId}`, { status });
      await fetchProfile();
      toast.success(`Interest ${status} successfully!`);
    } catch (error) {
      console.error('Error updating interest:', error);
      toast.error('Failed to update interest status');
    }
  };

  const deleteFile = async (filename) => {
    try {
      await axios.delete(`/api/farmers/files/${filename}`);
      await fetchProfile();
      toast.success('File deleted successfully!');
    } catch (error) {
      console.error('Error deleting file:', error);
      toast.error('Failed to delete file');
    }
  };

  const deleteLandownerDocument = async (docId) => {
    try {
      await axios.delete(`/api/farmers/profile/landowner/documents/${docId}`);
      toast.success('Document removed');
      await fetchProfile();
    } catch (error) {
      console.error('Error deleting landowner document:', error);
      toast.error(error.response?.data?.message || 'Failed to delete document');
    }
  };

  const deleteBuyerDocument = async (docId) => {
    try {
      await axios.delete(`/api/farmers/profile/buyer/documents/${docId}`);
      toast.success('Document removed');
      await fetchProfile();
    } catch (error) {
      console.error('Error deleting buyer document:', error);
      toast.error(error.response?.data?.message || 'Failed to delete document');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  const navigationItems = [
    { id: 'overview', label: 'Overview', icon: <Leaf className="w-5 h-5" /> },
    { id: 'profile', label: 'Profile', icon: <User className="w-5 h-5" /> },
    { id: 'buyers', label: 'Interested Buyers', icon: <Users className="w-5 h-5" /> },
    { id: 'contracts', label: 'Buyer Contracts', icon: <FileText className="w-5 h-5" /> },
    { id: 'progress', label: 'Buyer Progress Updates', icon: <TrendingUp className="w-5 h-5" /> },
    { id: 'landowner-contracts', label: 'Landowner Contracts', icon: <FileText className="w-5 h-5" /> },
    { id: 'landowner-progress', label: 'Landowner Progress', icon: <TrendingUp className="w-5 h-5" /> },
    { id: 'availableBuyers', label: 'All Buyers', icon: <Users className="w-5 h-5" /> },
    { id: 'lands', label: 'Available Lands', icon: <MapPin className="w-5 h-5" /> },
    { id: 'land-interests', label: 'Land Interests', icon: <Eye className="w-5 h-5" /> },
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

  const filteredLands = availableLands.filter(land =>
    land.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    land.location?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    land.area?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    land.availableCrops?.some(crop => crop.toLowerCase().includes(searchQuery.toLowerCase()))
  );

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
              <Users className="w-8 h-8 text-primary-600 mr-2" />
              <span className="text-xl font-bold text-gray-900">Farmer Dashboard</span>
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
            {navigationItems.map((item) => (
              <button
                key={item.id}
                    onClick={() => { setActiveTab(item.id); setMobileSidebarOpen(false); }}
                    className={`flex items-center gap-3 rounded-md px-3 py-2 text-sm transition ${activeTab === item.id ? 'bg-green-100 text-green-800' : 'text-gray-700 hover:bg-gray-50'}`}
              >
                {item.icon}
                <span>{item.label}</span>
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
            {navigationItems.map((item) => (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center ${sidebarCollapsed ? 'justify-center' : 'justify-start'} gap-3 rounded-md px-3 py-2 text-sm transition ${activeTab === item.id ? 'bg-green-100 text-green-800' : 'text-gray-700 hover:bg-gray-50'}`}
                title={sidebarCollapsed ? item.label : undefined}
              >
                {item.icon}
                {!sidebarCollapsed && <span>{item.label}</span>}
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
                  <Leaf className="w-12 h-12 text-primary-600 mx-auto mb-2" />
                  <h3 className="text-2xl font-bold text-gray-900">
                    {profile?.interestedLandowners?.length || 0}
                  </h3>
                  <p className="text-gray-600">Land Interests</p>
                </div>
              </div>
              
              <div className="card">
                <div className="card-body text-center">
                  <Building2 className="w-12 h-12 text-primary-600 mx-auto mb-2" />
                  <h3 className="text-2xl font-bold text-gray-900">
                    {profile?.interestedBuyers?.length || 0}
                  </h3>
                  <p className="text-gray-600">Buyer Interests</p>
                </div>
              </div>
              
              <div className="card">
                <div className="card-body text-center">
                  <Crop className="w-12 h-12 text-primary-600 mx-auto mb-2" />
                  <h3 className="text-2xl font-bold text-gray-900">
                    {profile?.cropDetails?.length || 0}
                  </h3>
                  <p className="text-gray-600">Crops Available</p>
                </div>
              </div>
              
              <div className="card">
                <div className="card-body text-center">
                  <MapPin className="w-12 h-12 text-primary-600 mx-auto mb-2" />
                  <h3 className="text-2xl font-bold text-gray-900">
                    {profile?.farmDetails?.size || 0} {profile?.farmDetails?.unit || 'acres'}
                  </h3>
                  <p className="text-gray-600">Farm Size</p>
                </div>
              </div>
            </div>

            <div className="grid md:grid-cols-2 gap-6">
              <div className="card">
                <div className="card-header">
                  <h3 className="text-lg font-medium text-gray-900">Farm Information</h3>
                </div>
                <div className="card-body">
                  <p className="text-gray-600">Location: {profile?.farmDetails?.location || 'Not specified'}</p>
                  <p className="text-gray-600">Climate: {profile?.climateSuitability || 'Not specified'}</p>
                  <p className="text-gray-600">Resources: {Object.keys(profile?.resourceAvailability || {}).filter(key => profile.resourceAvailability[key]).join(', ') || 'None specified'}</p>
                </div>
              </div>

              <div className="card">
                <div className="card-header">
                  <h3 className="text-lg font-medium text-gray-900">Recent Activities</h3>
                </div>
                <div className="card-body">
                  <div className="space-y-2">
                    {profile?.interestedLandowners?.slice(0, 3).map((interest, index) => (
                      <div key={index} className="text-sm text-gray-600">
                        <span className="font-medium">Land Interest:</span> {interest.status} - {new Date(interest.interestDate).toLocaleDateString()}
                      </div>
                    ))}
                    {profile?.interestedBuyers?.slice(0, 3).map((interest, index) => (
                      <div key={index} className="text-sm text-gray-600">
                        <span className="font-medium">Buyer Interest:</span> {interest.status} - {new Date(interest.interestDate).toLocaleDateString()}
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
            <div className="card-body space-y-6">
              {/* Landowner-Facing Profile */}
              <div className="border-t pt-6">
                <div className="flex justify-between items-center mb-4">
                  <h4 className="text-lg font-medium text-gray-900">Farmer Profile for Landowners</h4>
                  {landownerEditMode ? (
                    <div className="space-x-2">
                      <button onClick={saveLandownerProfile} className="btn-primary text-sm">Save</button>
                      <button onClick={() => { setLandownerEditMode(false); fetchProfile(); }} className="btn-secondary text-sm">Cancel</button>
                    </div>
                  ) : (
                    <button onClick={() => setLandownerEditMode(true)} className="btn-outline text-sm">
                      <Edit className="w-4 h-4 mr-2" />
                      Edit Landowner Profile
                    </button>
                  )}
                </div>
                <div className="grid md:grid-cols-2 gap-4">
                  <div>
                    <label className="form-label">Display Name</label>
                    <input
                      type="text"
                      value={landownerForm.name || ''}
                      onChange={(e) => handleLandownerInputChange('name', e.target.value)}
                      disabled={!landownerEditMode}
                      className="form-input disabled:bg-gray-50"
                    />
                  </div>
                  <div>
                    <label className="form-label">Experience</label>
                    <input
                      type="text"
                      value={landownerForm.experience || ''}
                      onChange={(e) => handleLandownerInputChange('experience', e.target.value)}
                      disabled={!landownerEditMode}
                      className="form-input disabled:bg-gray-50"
                    />
                  </div>
                  <div>
                    <label className="form-label">Primary Crop</label>
                    <input
                      type="text"
                      value={landownerForm.primaryCrop || ''}
                      onChange={(e) => handleLandownerInputChange('primaryCrop', e.target.value)}
                      disabled={!landownerEditMode}
                      className="form-input disabled:bg-gray-50"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="form-label">Land Capacity (size)</label>
                      <input
                        type="number"
                        value={landownerForm.landCapacity?.size || 0}
                        onChange={(e) => handleLandownerInputChange('landCapacity.size', e.target.value)}
                        disabled={!landownerEditMode}
                        className="form-input disabled:bg-gray-50"
                      />
                    </div>
                    <div>
                      <label className="form-label">Unit</label>
                      <select
                        value={landownerForm.landCapacity?.unit || 'acres'}
                        onChange={(e) => handleLandownerInputChange('landCapacity.unit', e.target.value)}
                        disabled={!landownerEditMode}
                        className="form-input disabled:bg-gray-50"
                      >
                        <option value="acres">Acres</option>
                        <option value="hectares">Hectares</option>
                        <option value="sqft">Sq Ft</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="form-label">Work Capacity</label>
                    <input
                      type="text"
                      value={landownerForm.workCapacity || ''}
                      onChange={(e) => handleLandownerInputChange('workCapacity', e.target.value)}
                      disabled={!landownerEditMode}
                      className="form-input disabled:bg-gray-50"
                    />
                  </div>
                  <div>
                    <label className="form-label">Availability Duration</label>
                    <input
                      type="text"
                      value={landownerForm.availabilityDuration || ''}
                      onChange={(e) => handleLandownerInputChange('availabilityDuration', e.target.value)}
                      disabled={!landownerEditMode}
                      className="form-input disabled:bg-gray-50"
                      placeholder="e.g., 6 months"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="form-label">Tools / Machinery (comma separated)</label>
                    <input
                      type="text"
                      value={landownerForm.toolsMachinery || ''}
                      onChange={(e) => handleLandownerInputChange('toolsMachinery', e.target.value)}
                      disabled={!landownerEditMode}
                      className="form-input disabled:bg-gray-50"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="form-label">Notes</label>
                    <textarea
                      value={landownerForm.notes || ''}
                      onChange={(e) => handleLandownerInputChange('notes', e.target.value)}
                      disabled={!landownerEditMode}
                      rows={3}
                      className="form-input disabled:bg-gray-50"
                    />
                  </div>
                </div>
                <div className="mt-4">
                  <FileUpload
                    title="Landowner Profile Documents"
                    description="Upload IDs, soil reports, or machinery documents"
                    endpoint="/api/farmers/profile/landowner/documents"
                    acceptedTypes=".pdf,.doc,.docx,.jpg,.jpeg,.png"
                    inputId="farmer-landowner-docs-upload"
                    onUploadSuccess={() => fetchProfile()}
                  />
                  <div className="mt-4 space-y-2">
                    {landownerProfile?.documents?.length ? (
                      landownerProfile.documents.map((doc, idx) => (
                        <div key={doc._id || idx} className="flex items-center justify-between p-2 border rounded">
                          <div className="flex items-center space-x-2 text-sm text-gray-700">
                            <FileText className="w-4 h-4 text-gray-500" />
                            <span>{doc.originalName}</span>
                          </div>
                          <div className="flex items-center space-x-3">
                            <a
                              href={`${backendBase}${doc.path}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-primary-600 hover:text-primary-800 text-sm"
                            >
                              View
                            </a>
                            <button
                              type="button"
                              onClick={() => deleteLandownerDocument(doc._id)}
                              className="text-red-600 hover:text-red-800 text-sm"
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
              </div>

              {/* Buyer-Facing Profile */}
              <div className="border-t pt-6">
                <div className="flex justify-between items-center mb-4">
                  <h4 className="text-lg font-medium text-gray-900">Farmer Profile for Buyers</h4>
                  {buyerEditMode ? (
                    <div className="space-x-2">
                      <button onClick={saveBuyerProfile} className="btn-primary text-sm">Save</button>
                      <button onClick={() => { setBuyerEditMode(false); fetchProfile(); }} className="btn-secondary text-sm">Cancel</button>
                    </div>
                  ) : (
                    <button onClick={() => setBuyerEditMode(true)} className="btn-outline text-sm">
                      <Edit className="w-4 h-4 mr-2" />
                      Edit Buyer Profile
                    </button>
                  )}
                </div>
                <div className="grid md:grid-cols-2 gap-4">
                  <div>
                    <label className="form-label">Display Name</label>
                    <input
                      type="text"
                      value={buyerForm.name || ''}
                      onChange={(e) => handleBuyerInputChange('name', e.target.value)}
                      disabled={!buyerEditMode}
                      className="form-input disabled:bg-gray-50"
                    />
                  </div>
                  <div>
                    <label className="form-label">Supply Capacity</label>
                    <input
                      type="text"
                      value={buyerForm.supplyCapacity || ''}
                      onChange={(e) => handleBuyerInputChange('supplyCapacity', e.target.value)}
                      disabled={!buyerEditMode}
                      className="form-input disabled:bg-gray-50"
                      placeholder="e.g., 5 tons / month"
                    />
                  </div>
                  <div>
                    <label className="form-label">Crop Quality Grade</label>
                    <input
                      type="text"
                      value={buyerForm.cropQuality || ''}
                      onChange={(e) => handleBuyerInputChange('cropQuality', e.target.value)}
                      disabled={!buyerEditMode}
                      className="form-input disabled:bg-gray-50"
                    />
                  </div>
                  <div>
                    <label className="form-label">Crop Type</label>
                    <input
                      type="text"
                      value={buyerForm.cropType || ''}
                      onChange={(e) => handleBuyerInputChange('cropType', e.target.value)}
                      disabled={!buyerEditMode}
                      className="form-input disabled:bg-gray-50"
                    />
                  </div>
                  <div>
                    <label className="form-label">Pricing</label>
                    <input
                      type="text"
                      value={buyerForm.pricing || ''}
                      onChange={(e) => handleBuyerInputChange('pricing', e.target.value)}
                      disabled={!buyerEditMode}
                      className="form-input disabled:bg-gray-50"
                      placeholder="e.g., ₹20/kg fixed"
                    />
                  </div>
                  <div>
                    <label className="form-label">Experience</label>
                    <input
                      type="text"
                      value={buyerForm.experience || ''}
                      onChange={(e) => handleBuyerInputChange('experience', e.target.value)}
                      disabled={!buyerEditMode}
                      className="form-input disabled:bg-gray-50"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="form-label">Logistics / Storage</label>
                    <textarea
                      value={buyerForm.logisticsStorage || ''}
                      onChange={(e) => handleBuyerInputChange('logisticsStorage', e.target.value)}
                      disabled={!buyerEditMode}
                      rows={2}
                      className="form-input disabled:bg-gray-50"
                      placeholder="Describe transportation or storage capabilities"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="form-label">Notes</label>
                    <textarea
                      value={buyerForm.notes || ''}
                      onChange={(e) => handleBuyerInputChange('notes', e.target.value)}
                      disabled={!buyerEditMode}
                      rows={3}
                      className="form-input disabled:bg-gray-50"
                    />
                  </div>
                </div>
                <div className="mt-4">
                  <FileUpload
                    title="Buyer Profile Documents"
                    description="Upload quality certificates, IDs, logistics proofs"
                    endpoint="/api/farmers/profile/buyer/documents"
                    acceptedTypes=".pdf,.doc,.docx,.jpg,.jpeg,.png"
                    inputId="farmer-buyer-docs-upload"
                    onUploadSuccess={() => fetchProfile()}
                  />
                  <div className="mt-4 space-y-2">
                    {buyerProfile?.documents?.length ? (
                      buyerProfile.documents.map((doc, idx) => (
                        <div key={doc._id || idx} className="flex items-center justify-between p-2 border rounded">
                          <div className="flex items-center space-x-2 text-sm text-gray-700">
                            <FileText className="w-4 h-4 text-gray-500" />
                            <span>{doc.originalName}</span>
                          </div>
                          <div className="flex items-center space-x-3">
                            <a
                              href={`${backendBase}${doc.path}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-primary-600 hover:text-primary-800 text-sm"
                            >
                              View
                            </a>
                            <button
                              type="button"
                              onClick={() => deleteBuyerDocument(doc._id)}
                              className="text-red-600 hover:text-red-800 text-sm"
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
              </div>
            </div>
          </div>
        )}

        {/* Available Lands Tab */}
        {activeTab === 'lands' && (
          <div className="space-y-6">
            <div className="card">
              <div className="card-header">
                <h3 className="text-lg font-medium text-gray-900">Available Lands</h3>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                  <input
                    type="text"
                    placeholder="Search lands..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="form-input pl-10 w-64"
                  />
                </div>
              </div>
              <div className="card-body">
                {filteredLands.length > 0 ? (
                  <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {filteredLands.map((land, index) => (
                      <div key={index} className="border rounded-lg p-4 hover:shadow-md transition-shadow">
                        <div className="flex justify-between items-start mb-3">
                          <div>
                            <h4 className="font-medium text-gray-900">{land.name}</h4>
                            <span className="text-sm text-gray-500">{land.landDetails?.size} {land.landDetails?.unit}</span>
                          </div>
                          <span className="px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800">Available</span>
                        </div>
                        <div className="space-y-2 text-sm text-gray-600 mb-4">
                          <p><MapPin className="w-4 h-4 inline mr-1" /> {land.landDetails?.location}</p>
                          <p><Leaf className="w-4 h-4 inline mr-1" /> {land.landDetails?.area}</p>
                          <p>Soil: {land.landDetails?.soilType}</p>
                          <p>Climate: {land.landDetails?.climaticConditions}</p>
                          <p>Crops: {land.availableCrops?.join(', ')}</p>
                          <p>Phone: {land.contactInfo?.phone || 'Not provided'}</p>
                          <p>Email: {land.userId?.email || 'Not provided'}</p>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            onClick={() => {
                              axios.get(`/api/landowners/public/${land._id}`).then((res) => openProfileDetail(res.data.landowner, 'landowner')).catch(() => toast.error('Failed to load landowner profile'));
                            }}
                            className="btn-secondary w-full"
                          >
                            <Eye className="w-4 h-4 mr-2" />
                            View Profile
                          </button>
                          <button
                            onClick={() => showInterestInLand(land._id)}
                            className="btn-primary w-full"
                          >
                            <Send className="w-4 h-4 mr-2" />
                            Send Request
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-gray-500 text-center py-8">
                    {searchQuery ? 'No lands found matching your search.' : 'No lands available at the moment.'}
                  </p>
                )}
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
                            <h4 className="font-medium text-gray-900 capitalize">From {displayRole}</h4>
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

        {/* Interested Buyers Tab */}
        {activeTab === 'buyers' && (
          <div className="space-y-6">
            <div className="card">
              <div className="card-header">
                <h3 className="text-lg font-medium text-gray-900">Interested Buyers</h3>
              </div>
              <div className="card-body">
                {profile?.interestedBuyers?.length > 0 ? (
                  <div className="space-y-4">
                    {profile.interestedBuyers.map((interest, index) => (
                      <div key={index} className="border rounded-lg p-4">
                        <div className="flex justify-between items-start mb-3">
                          <div>
                            <h4 className="font-medium text-gray-900">
                              {interest.buyerId?.name || 'Unknown Buyer'}
                            </h4>
                            <p className="text-sm text-gray-600">
                              {interest.buyerId?.companyName && `Company: ${interest.buyerId.companyName}`}
                            </p>
                            <p className="text-sm text-gray-600">
                              Phone: {interest.buyerId?.contactInfo?.phone || 'Not provided'}
                            </p>
                          </div>
                          <div className="flex items-center space-x-2">
                            <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(interest.status)}`}>
                              {interest.status}
                            </span>
                            {getStatusIcon(interest.status)}
                          </div>
                        </div>
                        
                        {interest.buyerId?.cropRequirements && (
                          <div className="text-sm text-gray-600 mb-3">
                            <p>Required Crops: {interest.buyerId.cropRequirements.map(crop => `${crop.cropName} (${crop.quantity} ${crop.unit})`).join(', ')}</p>
                            <p>Price Range: ₹{interest.buyerId.priceRange?.min} - ₹{interest.buyerId.priceRange?.max} {interest.buyerId.priceRange?.unit}</p>
                          </div>
                        )}

                        {interest.status === 'pending' && (
                          <div className="flex space-x-2">
                            <button
                              onClick={() => updateBuyerInterest(interest.buyerId._id, 'accepted')}
                              className="btn-primary text-sm"
                            >
                              Accept
                            </button>
                            <button
                              onClick={() => updateBuyerInterest(interest.buyerId._id, 'rejected')}
                              className="btn-secondary text-sm"
                            >
                              Reject
                            </button>
                          </div>
                        )}
                        {interest.status === 'accepted' && (
                          <div className="mt-3">
                            <button
                              onClick={() => openCreateContract(interest.buyerId)}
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
                  <p className="text-gray-500 text-center py-8">No buyers have shown interest yet.</p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Available Buyers Tab */}
        {activeTab === 'availableBuyers' && (
          <div className="space-y-6">
            <div className="card">
              <div className="card-header">
                <h3 className="text-lg font-medium text-gray-900">Available Buyers</h3>
              </div>
              <div className="card-body">
                {availableBuyers.length > 0 ? (
                  <div className="space-y-4">
                    {availableBuyers.map((buyer, index) => (
                      <div key={index} className="border rounded-lg p-4">
                        <div className="flex justify-between items-start mb-3">
                          <div>
                            <h4 className="font-medium text-gray-900">
                              {buyer.name || 'Unknown Buyer'}
                            </h4>
                            <p className="text-sm text-gray-600">
                              {buyer.companyName && `Company: ${buyer.companyName}`}
                            </p>
                            <p className="text-sm text-gray-600">
                              Phone: {buyer.contactInfo?.phone || 'Not provided'}
                            </p>
                          </div>
                          <div className="flex items-center space-x-2">
                            <span className="px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                              Available
                            </span>
                          </div>
                        </div>
                        
                        {buyer.cropRequirements && (
                          <div className="text-sm text-gray-600 mb-3">
                            <p>Required Crops: {buyer.cropRequirements.map(crop => `${crop.cropName} (${crop.quantity} ${crop.unit})`).join(', ')}</p>
                            <p>Price Range: ₹{buyer.priceRange?.min} - ₹{buyer.priceRange?.max} {buyer.priceRange?.unit}</p>
                          </div>
                        )}
                        <div className="flex items-center justify-between text-xs text-gray-500 mb-2">
                          <span className={`status-badge ${buyer.isAvailable ? 'status-active' : 'status-cancelled'}`}>
                            {buyer.isAvailable ? 'Available' : 'Not Available'}
                          </span>
                          <span>{(buyer.images?.length || 0)} images • {(buyer.requirementDocs?.length || 0)} docs</span>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <button
                            onClick={() => {
                              axios.get(`/api/buyers/public/${buyer._id}`).then((res) => openProfileDetail(res.data.buyer, 'buyer')).catch(() => toast.error('Failed to load buyer profile'));
                            }}
                            className="btn-secondary w-full"
                          >
                            <Eye className="w-4 h-4 mr-2" />
                            View Profile
                          </button>
                          <button
                            onClick={() => sendInterestToBuyer(buyer._id)}
                            className="btn-primary w-full"
                          >
                            <Send className="w-4 h-4 mr-2" />
                            Send Request
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-gray-500 text-center py-8">No buyers are currently available.</p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Land Interests Tab */}
        {activeTab === 'land-interests' && (
          <div className="space-y-6">
            <div className="card">
              <div className="card-header">
                <h3 className="text-lg font-medium text-gray-900">Land Interests</h3>
              </div>
              <div className="card-body">
                {profile?.interestedLandowners?.length > 0 ? (
                  <div className="space-y-4">
                    {profile.interestedLandowners.map((interest, index) => (
                      <div key={index} className="border rounded-lg p-4">
                        <div className="flex justify-between items-start mb-3">
                          <div>
                            <h4 className="font-medium text-gray-900">
                              {interest.landownerId?.name || 'Unknown Landowner'}
                            </h4>
                            <p className="text-sm text-gray-600">
                              Phone: {interest.landownerId?.contactInfo?.phone || 'Not provided'}
                            </p>
                            <p className="text-sm text-gray-600">
                              Email: {interest.landownerId?.userId?.email || 'Not provided'}
                            </p>
                          </div>
                          <div className="flex items-center space-x-2">
                            <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(interest.status)}`}>
                              {interest.status}
                            </span>
                            {getStatusIcon(interest.status)}
                          </div>
                        </div>

                        {interest.landownerId?.landDetails && (
                          <div className="text-sm text-gray-600 mb-3">
                            <p>Land Size: {interest.landownerId.landDetails.size} {interest.landownerId.landDetails.unit}</p>
                            <p>Location: {interest.landownerId.landDetails.location}</p>
                            <p>Area: {interest.landownerId.landDetails.area}</p>
                          </div>
                        )}

                        {interest.status === 'pending' && (
                          <div className="flex space-x-2">
                            <button
                              onClick={() => updateLandownerInterest(interest.landownerId._id, 'accepted')}
                              className="btn-primary text-sm"
                            >
                              Accept
                            </button>
                            <button
                              onClick={() => updateLandownerInterest(interest.landownerId._id, 'rejected')}
                              className="btn-secondary text-sm"
                            >
                              Reject
                            </button>
                          </div>
                        )}
                        {interest.status === 'accepted' && (
                          <div className="mt-3">
                            <button
                              onClick={() => openCreateLandownerContract(interest.landownerId)}
                              className="btn-primary text-sm"
                            >
                              Create Contract with Landowner
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-gray-500 text-center py-8">No land interests yet.</p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Contracts Tab */}
        {activeTab === 'contracts' && (
          <div className="space-y-6">
            <div className="card">
              <div className="card-header">
                <h3 className="text-lg font-medium text-gray-900">My Buyer Contracts</h3>
              </div>
              <div className="card-body">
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
                          <p>Buyer: {selectedContract.buyerId?.name || selectedContract.buyerId?.companyName}</p>
                      <p>Description: {selectedContract.description || 'No description'}</p>
                      <p>Agreement Date: {new Date(selectedContract.agreementDate).toLocaleDateString()}</p>
                      <p>Status: {selectedContract.status}</p>
                        </div>
                    {selectedContract.status === 'Pending' && (
                      <div className="p-4 bg-yellow-50 text-yellow-700 rounded">
                        Contract is pending approval by both parties.
                        {!selectedContract.farmerApproved && (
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
                        Contract is active! You can now update progress.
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
                              <p>Buyer: {contract.buyerId?.name || contract.buyerId?.companyName}</p>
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
                {!selectedContract && contracts.length === 0 && (
                  <div className="text-center py-8">
                    <TrendingUp className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                    <p className="text-gray-500">No buyer contracts found.</p>
                    <p className="text-sm text-gray-400 mt-2">Contracts will appear here once you have accepted buyers and created agreements.</p>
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
                <h3 className="text-lg font-medium text-gray-900">My Landowner Contracts</h3>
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
                          <p>Landowner: {contract.landownerId?.name || contract.landownerId?.companyName}</p>
                          <p>Location: {contract.landDetails?.location}</p>
                          <p>Duration: {contract.contractTerms?.duration} months</p>
                          <p>Rent: ₹{contract.contractTerms?.rentAmount} {contract.contractTerms?.rentUnit}</p>
                        </div>
                        <div className="flex space-x-2">
                          {contract.status === 'Pending' && !contract.farmerApproved && (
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
                    <p className="text-gray-500">No landowner contracts found.</p>
                    <p className="text-sm text-gray-400 mt-2">Contracts will appear here once you have accepted landowners and created agreements.</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Progress Updates Tab */}
        {activeTab === 'progress' && (
          <div className="space-y-6">
            <div className="card">
              <div className="card-header">
                <h3 className="text-lg font-medium text-gray-900">Buyer Progress Updates</h3>
              </div>
              <div className="card-body">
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
                    <ProgressUpdates
                      contract={selectedContract}
                      userRole="farmer"
                      onUpdate={async () => {
                        const { data } = await axios.get(`/api/progress/contracts/${selectedContract._id}`);
                        setSelectedContract(data.contract);
                      }}
                    />
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <TrendingUp className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                    <p className="text-gray-500">Select a contract to view progress updates.</p>
                    <p className="text-sm text-gray-400 mt-2">Go to the Buyer Contracts tab to select a contract.</p>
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
                <h3 className="text-lg font-medium text-gray-900">Landowner Progress Updates</h3>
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
                          <p>Landowner: {contract.landownerId?.name || contract.landownerId?.companyName}</p>
                          <p>Land: {contract.landDetails?.size} {contract.landDetails?.unit} at {contract.landDetails?.location}</p>
                          <p>Duration: {contract.contractTerms?.duration} months</p>
                          <p>Rent: ₹{contract.contractTerms?.rentAmount} {contract.contractTerms?.rentUnit}</p>
                        </div>
                        {contract.status === 'Active' && (
                          <LandownerProgressUpdates
                            contract={contract}
                            userRole="farmer"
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
                    <p className="text-sm text-gray-400 mt-2">Go to the Landowner Contracts tab to view your contracts.</p>
                  </div>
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
                  {/* Buyer Contracts */}
                  {contracts.map((contract) => (
                    <div key={contract._id} className="border rounded-lg p-4">
                      <div className="flex justify-between items-center">
                        <div>
                          <h4 className="font-medium text-gray-900">
                            Contract with {contract.buyerId?.name || contract.buyerId?.companyName}
                          </h4>
                          <p className="text-sm text-gray-600">{contract.cropName} - {contract.quantity} {contract.unit}</p>
                        </div>
                        <button
                          onClick={() => {
                            setSelectedChatContract({
                              contractId: contract._id,
                              contractType: 'Contract',
                              otherParty: {
                                userId: contract.buyerId?.userId || contract.buyerId?._id,
                                role: 'buyer',
                                name: contract.buyerId?.name || contract.buyerId?.companyName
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
                  
                  {/* Landowner Contracts */}
                  {landownerContracts.map((contract) => (
                    <div key={contract._id} className="border rounded-lg p-4">
                      <div className="flex justify-between items-center">
                        <div>
                          <h4 className="font-medium text-gray-900">
                            Contract with {contract.landownerId?.name}
                          </h4>
                          <p className="text-sm text-gray-600">{contract.title}</p>
                        </div>
                        <button
                          onClick={() => {
                            setSelectedChatContract({
                              contractId: contract._id,
                              contractType: 'LandownerContract',
                              otherParty: {
                                userId: contract.landownerId?.userId || contract.landownerId?._id,
                                role: 'landowner',
                                name: contract.landownerId?.name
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
                  
                  {contracts.length === 0 && landownerContracts.length === 0 && (
                    <p className="text-gray-500 text-center py-8">No active contracts. Messages will appear here once you have contracts.</p>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
      {/* End of shell flex container */}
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
      {isCreateContractOpen && selectedBuyerForContract && (
        <CreateContractModal
          isOpen={isCreateContractOpen}
          onClose={closeCreateContract}
          onSubmit={handleCreateContract}
          buyer={selectedBuyerForContract}
          userRole="farmer"
          currentUserProfile={profile}
          onContractCreated={() => { fetchContracts(); fetchProfile(); }}
        />
      )}

      {/* Create Landowner Contract Modal */}
      {isCreateLandownerContractOpen && selectedLandownerForContract && (
        <CreateLandownerContractModal
          isOpen={isCreateLandownerContractOpen}
          onClose={closeCreateLandownerContract}
          landowner={selectedLandownerForContract}
          userRole="farmer"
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

export default FarmerDashboard;
