import React, { useState } from 'react';
import { X, Save } from 'lucide-react';
import axios from 'axios';
import toast from 'react-hot-toast';

const CreateContractModal = ({ isOpen, onClose, farmer, buyer, userRole, currentUserProfile, onContractCreated }) => {
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    agreementDate: '',
    cropType: '',
    quantity: '',
    price: '',
    deliveryDate: '',
    // Farmer Parameters
    cropQualityGrade: 'A',
    moisturePercentage: '',
    cropSize: '',
    harvestDate: '',
    harvestMethod: 'manual',
    packagingType: 'jute_bags',
    hasStorage: false,
    storageDuration: '',
    storageConditions: '',
    transportationResponsibility: 'buyer',
    // Buyer Parameters
    priceLockGuarantee: 'fixed_price',
    qualityVerificationConditions: '',
    deliveryLocation: 'warehouse_drop',
    deliveryLocationDetails: '',
    paymentMode: 'bank_transfer',
    paymentSchedule: '',
    returnPolicy: ''
  });
  const [loading, setLoading] = useState(false);
  const [documentFile, setDocumentFile] = useState(null);

  const handleInputChange = (field, value) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    // Client-side validation
    if (!formData.title || !formData.description || !formData.cropType || !formData.quantity || !formData.price || !formData.deliveryDate) {
      toast.error('Please fill in all required fields');
      setLoading(false);
      return;
    }

    if (!documentFile) {
      toast.error('Please upload a contract document');
      setLoading(false);
      return;
    }

    try {
      // Determine farmer and buyer IDs based on user role
      let farmerId, buyerId;
      
      if (userRole === 'farmer') {
        // Current user is farmer, so they are the farmer
        farmerId = currentUserProfile?._id;
        buyerId = buyer?._id;
      } else if (userRole === 'buyer') {
        // Current user is buyer, so they are the buyer
        buyerId = currentUserProfile?._id;
        farmerId = farmer?._id;
      } else {
        toast.error('Invalid user role');
        setLoading(false);
        return;
      }

      if (!farmerId || !buyerId) {
        toast.error('Unable to determine contract parties');
        setLoading(false);
        return;
      }

      const data = new FormData();
      data.append('farmerId', farmerId);
      data.append('buyerId', buyerId);
      data.append('title', formData.title);
      data.append('description', formData.description);
      data.append('cropType', formData.cropType);
      data.append('quantity', formData.quantity);
      data.append('price', formData.price);
      data.append('deliveryDate', formData.deliveryDate);
      if (formData.agreementDate) data.append('agreementDate', formData.agreementDate);
      if (documentFile) data.append('contractFile', documentFile);
      
      // Add farmer parameters
      data.append('farmerParameters', JSON.stringify({
        cropQualityGrade: formData.cropQualityGrade,
        moisturePercentage: formData.moisturePercentage ? parseFloat(formData.moisturePercentage) : null,
        cropSize: formData.cropSize,
        harvestDate: formData.harvestDate || null,
        harvestMethod: formData.harvestMethod,
        packagingType: formData.packagingType,
        storageRequirements: {
          hasStorage: formData.hasStorage,
          storageDuration: formData.storageDuration ? parseInt(formData.storageDuration) : null,
          storageConditions: formData.storageConditions
        },
        transportationResponsibility: formData.transportationResponsibility
      }));
      
      // Add buyer parameters
      data.append('buyerParameters', JSON.stringify({
        priceLockGuarantee: formData.priceLockGuarantee,
        qualityVerificationConditions: formData.qualityVerificationConditions,
        deliveryLocation: formData.deliveryLocation,
        deliveryLocationDetails: formData.deliveryLocationDetails,
        paymentMode: formData.paymentMode,
        paymentSchedule: formData.paymentSchedule,
        returnPolicy: formData.returnPolicy
      }));

      const response = await axios.post('/api/contracts/createContractWithUpload', data, {
        headers: { 
          'Content-Type': 'multipart/form-data',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });

      toast.success('Contract created successfully!');
      if (onContractCreated) {
        onContractCreated(response.data.contract);
      }
      onClose();
    } catch (error) {
      console.error('Error creating contract:', error);
      toast.error(error.response?.data?.message || 'Failed to create contract');
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full mx-4 max-h-[90vh] overflow-y-auto">
        <div className="flex justify-between items-center p-6 border-b">
          <h3 className="text-lg font-medium text-gray-900">Create Contract</h3>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Title</label>
            <input
              type="text"
              value={formData.title}
              onChange={(e) => handleInputChange('title', e.target.value)}
              required
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
              placeholder="Contract title"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
            <textarea
              value={formData.description}
              onChange={(e) => handleInputChange('description', e.target.value)}
              rows={4}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
              placeholder="Describe agreement terms"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Agreement Date
            </label>
            <input
              type="date"
              value={formData.agreementDate}
              onChange={(e) => handleInputChange('agreementDate', e.target.value)}
              min={new Date().toISOString().split('T')[0]}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
            />
          </div>

          <div className="bg-gray-50 p-4 rounded-md">
            <h4 className="font-medium text-gray-900 mb-2">Contract Summary</h4>
            <div className="text-sm text-gray-600 space-y-1">
              <p><strong>Farmer:</strong> {userRole === 'farmer' ? (currentUserProfile?.name || currentUserProfile?.companyName) : (farmer?.name || farmer?.companyName)}</p>
              <p><strong>Buyer:</strong> {userRole === 'buyer' ? (currentUserProfile?.name || currentUserProfile?.companyName) : (buyer?.name || buyer?.companyName)}</p>
              <p><strong>Title:</strong> {formData.title}</p>
              <p><strong>Crop Type:</strong> {formData.cropType || 'Not specified'}</p>
              <p><strong>Quantity:</strong> {formData.quantity ? `${formData.quantity} kg` : 'Not specified'}</p>
              <p><strong>Price:</strong> {formData.price ? `₹${formData.price} per kg` : 'Not specified'}</p>
              <p><strong>Delivery Date:</strong> {formData.deliveryDate || 'Not specified'}</p>
              <p><strong>Agreement Date:</strong> {formData.agreementDate || 'Not specified'}</p>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Crop Type</label>
            <input
              type="text"
              value={formData.cropType}
              onChange={(e) => handleInputChange('cropType', e.target.value)}
              required
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
              placeholder="e.g., Wheat, Rice, Corn"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Quantity (kg)</label>
            <input
              type="number"
              value={formData.quantity}
              onChange={(e) => handleInputChange('quantity', e.target.value)}
              required
              min="1"
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
              placeholder="Quantity in kg"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Price per kg (₹)</label>
            <input
              type="number"
              value={formData.price}
              onChange={(e) => handleInputChange('price', e.target.value)}
              required
              min="0.01"
              step="0.01"
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
              placeholder="Price per kg"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Expected Delivery Date</label>
            <input
              type="date"
              value={formData.deliveryDate}
              onChange={(e) => handleInputChange('deliveryDate', e.target.value)}
              required
              min={new Date().toISOString().split('T')[0]}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
            />
          </div>

          {/* Farmer Parameters Section */}
          {userRole === 'farmer' && (
            <div className="border-t pt-4">
              <h4 className="text-md font-medium text-gray-900 mb-3">Farmer-Specific Parameters</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Crop Quality Grade</label>
                  <select
                    value={formData.cropQualityGrade}
                    onChange={(e) => handleInputChange('cropQualityGrade', e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
                  >
                    <option value="A">Grade A</option>
                    <option value="B">Grade B</option>
                    <option value="C">Grade C</option>
                    <option value="Premium">Premium</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Moisture Percentage (%)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={formData.moisturePercentage}
                    onChange={(e) => handleInputChange('moisturePercentage', e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
                    placeholder="e.g., 12.5"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Crop Size</label>
                  <input
                    type="text"
                    value={formData.cropSize}
                    onChange={(e) => handleInputChange('cropSize', e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
                    placeholder="e.g., Medium, Large"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Harvest Date</label>
                  <input
                    type="date"
                    value={formData.harvestDate}
                    onChange={(e) => handleInputChange('harvestDate', e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Harvest Method</label>
                  <select
                    value={formData.harvestMethod}
                    onChange={(e) => handleInputChange('harvestMethod', e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
                  >
                    <option value="manual">Manual</option>
                    <option value="mechanical">Mechanical</option>
                    <option value="mixed">Mixed</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Packaging Type</label>
                  <select
                    value={formData.packagingType}
                    onChange={(e) => handleInputChange('packagingType', e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
                  >
                    <option value="jute_bags">Jute Bags</option>
                    <option value="plastic_crates">Plastic Crates</option>
                    <option value="loose">Loose</option>
                    <option value="custom">Custom</option>
                  </select>
                </div>
                <div className="md:col-span-2">
                  <label className="flex items-center">
                    <input
                      type="checkbox"
                      checked={formData.hasStorage}
                      onChange={(e) => handleInputChange('hasStorage', e.target.checked)}
                      className="mr-2"
                    />
                    <span className="text-sm text-gray-700">Farmer will provide temporary storage</span>
                  </label>
                </div>
                {formData.hasStorage && (
                  <>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Storage Duration (days)</label>
                      <input
                        type="number"
                        value={formData.storageDuration}
                        onChange={(e) => handleInputChange('storageDuration', e.target.value)}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
                        placeholder="Days"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Storage Conditions</label>
                      <input
                        type="text"
                        value={formData.storageConditions}
                        onChange={(e) => handleInputChange('storageConditions', e.target.value)}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
                        placeholder="e.g., Cool, dry place"
                      />
                    </div>
                  </>
                )}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Transportation Responsibility</label>
                  <select
                    value={formData.transportationResponsibility}
                    onChange={(e) => handleInputChange('transportationResponsibility', e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
                  >
                    <option value="farmer">Farmer</option>
                    <option value="buyer">Buyer</option>
                    <option value="shared">Shared</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* Buyer Parameters Section */}
          {userRole === 'buyer' && (
            <div className="border-t pt-4">
              <h4 className="text-md font-medium text-gray-900 mb-3">Buyer-Specific Parameters</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Price Lock Guarantee</label>
                  <select
                    value={formData.priceLockGuarantee}
                    onChange={(e) => handleInputChange('priceLockGuarantee', e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
                  >
                    <option value="fixed_price">Fixed Price</option>
                    <option value="market_based">Market-Based Rate</option>
                    <option value="hybrid">Hybrid</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Delivery Location</label>
                  <select
                    value={formData.deliveryLocation}
                    onChange={(e) => handleInputChange('deliveryLocation', e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
                  >
                    <option value="farm_pickup">Farm Pickup</option>
                    <option value="warehouse_drop">Warehouse Drop</option>
                    <option value="mandi_delivery">Mandi Delivery</option>
                  </select>
                </div>
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1">Delivery Location Details</label>
                  <input
                    type="text"
                    value={formData.deliveryLocationDetails}
                    onChange={(e) => handleInputChange('deliveryLocationDetails', e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
                    placeholder="Full address or location details"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Payment Mode</label>
                  <select
                    value={formData.paymentMode}
                    onChange={(e) => handleInputChange('paymentMode', e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
                  >
                    <option value="cash">Cash</option>
                    <option value="bank_transfer">Bank Transfer</option>
                    <option value="cheque">Cheque</option>
                    <option value="part_payment">Part Payment</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Payment Schedule</label>
                  <input
                    type="text"
                    value={formData.paymentSchedule}
                    onChange={(e) => handleInputChange('paymentSchedule', e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
                    placeholder="e.g., 50% advance, 50% on delivery"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1">Quality Verification Conditions</label>
                  <textarea
                    value={formData.qualityVerificationConditions}
                    onChange={(e) => handleInputChange('qualityVerificationConditions', e.target.value)}
                    rows={3}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
                    placeholder="Describe quality standards and inspection rules"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1">Return Policy</label>
                  <textarea
                    value={formData.returnPolicy}
                    onChange={(e) => handleInputChange('returnPolicy', e.target.value)}
                    rows={2}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
                    placeholder="What happens if crop fails quality check?"
                  />
                </div>
              </div>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Upload Contract Document (PDF/Image)</label>
            <input
              type="file"
              accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.gif,.webp"
              onChange={(e) => setDocumentFile(e.target.files?.[0] || null)}
              className="file-upload-input"
            />
          </div>

          <div className="flex space-x-3 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-primary-500"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 px-4 py-2 bg-primary-600 text-white rounded-md hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-primary-500 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center"
            >
              {loading ? (
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
              ) : (
                <>
                  <Save className="w-4 h-4 mr-2" />
                  Create Contract
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default CreateContractModal;

