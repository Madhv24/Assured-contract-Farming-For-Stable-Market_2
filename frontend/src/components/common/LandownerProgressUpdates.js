import React, { useState, useEffect } from 'react';
import { Plus, Upload, CheckCircle, Clock, Image as ImageIcon, Download, Edit, Save, X, MessageSquare, ThumbsUp, ThumbsDown, Trash2, FileText } from 'lucide-react';
import axios from 'axios';
import toast from 'react-hot-toast';

const LandownerProgressUpdates = ({ contract, userRole, onUpdate }) => {
  const [expandedStage, setExpandedStage] = useState(null);
  const [editingStage, setEditingStage] = useState(null);
  const [editData, setEditData] = useState({});
  const [uploadingFiles, setUploadingFiles] = useState({});
  const [showComments, setShowComments] = useState({});
  const [newComment, setNewComment] = useState({});
  const backendBase = process.env.REACT_APP_API_BASE || (window.location.port === '3000' || window.location.port === '3001' ? 'http://localhost:5000' : '');

  // Initialize progress updates if not present
  useEffect(() => {
    if (contract && (!contract.progressUpdates || contract.progressUpdates.length === 0)) {
      // Progress updates should be initialized on contract creation
      // This is just a safety check
    }
  }, [contract]);

  const getRemainingTimeLabel = () => {
    const endStr = contract?.contractTerms?.endDate;
    const end = endStr ? new Date(endStr) : null;
    if (!end) return null;
    const now = new Date();
    const ms = end.getTime() - now.getTime();
    const days = Math.ceil(ms / (1000 * 60 * 60 * 24));
    if (days > 0) return { text: `${days} days remaining`, style: 'text-green-700 bg-green-50 border-green-200' };
    if (days === 0) return { text: 'Due today', style: 'text-yellow-700 bg-yellow-50 border-yellow-200' };
    return { text: `${Math.abs(days)} days overdue`, style: 'text-red-700 bg-red-50 border-red-200' };
  };

  const handleEditStage = (stage) => {
    setEditingStage(stage.step);
    setEditData({
      status: stage.status,
      notes: stage.notes || '',
      description: stage.description || ''
    });
  };

  const handleSaveStage = async (step) => {
    try {
      const token = localStorage.getItem('token');
      await axios.put(`/api/landowner-contracts/${contract._id}/progress/${step}`, {
        status: editData.status,
        notes: editData.notes,
        description: editData.description
      }, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      setEditingStage(null);
      setEditData({});
      onUpdate();
      toast.success('Progress updated successfully!');
    } catch (error) {
      console.error('Error updating progress:', error);
      toast.error(error.response?.data?.message || 'Failed to update progress');
    }
  };

  const handleFileUpload = async (step, files) => {
    if (!files || files.length === 0) return;
    setUploadingFiles(prev => ({ ...prev, [step]: true }));

    try {
      const formData = new FormData();
      Array.from(files).forEach(file => {
        formData.append('files', file);
      });

      const token = localStorage.getItem('token');
      await axios.post(`/api/landowner-contracts/${contract._id}/progress/${step}/files`, formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
          'Authorization': `Bearer ${token}`
        }
      });

      onUpdate();
      toast.success('Files uploaded successfully!');
    } catch (error) {
      console.error('Error uploading files:', error);
      toast.error(error.response?.data?.message || 'Failed to upload files');
    } finally {
      setUploadingFiles(prev => ({ ...prev, [step]: false }));
    }
  };

  const handleAddComment = async (step) => {
    if (!newComment[step]?.trim()) return;
    
    try {
      const token = localStorage.getItem('token');
      await axios.post(`/api/landowner-contracts/${contract._id}/progress/${step}/comment`, {
        comment: newComment[step],
        role: userRole
      }, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      setNewComment(prev => ({ ...prev, [step]: '' }));
      onUpdate();
      toast.success('Comment added successfully!');
    } catch (error) {
      console.error('Error adding comment:', error);
      toast.error('Failed to add comment');
    }
  };

  const handleApproveReject = async (step, commentId, action) => {
    try {
      const token = localStorage.getItem('token');
      await axios.put(`/api/landowner-contracts/${contract._id}/progress/${step}/comment/${commentId}/${action}`, {}, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      onUpdate();
      toast.success(`Comment ${action === 'approve' ? 'approved' : 'rejected'} successfully!`);
    } catch (error) {
      console.error('Error updating comment:', error);
      toast.error('Failed to update comment');
    }
  };

  const getStatusIcon = (status) => {
    if (status === 'Completed') return <CheckCircle className="w-5 h-5 text-green-600" />;
    if (status === 'In Progress') return <Clock className="w-5 h-5 text-blue-600" />;
    return <Clock className="w-5 h-5 text-yellow-600" />;
  };

  const getStatusColor = (status) => {
    if (status === 'Completed') return 'bg-green-100 text-green-800 border-green-200';
    if (status === 'In Progress') return 'bg-blue-100 text-blue-800 border-blue-200';
    return 'bg-yellow-100 text-yellow-800 border-yellow-200';
  };

  const calculateProgress = () => {
    if (!contract.progressUpdates) return 0;
    const completed = contract.progressUpdates.filter(p => p.status === 'Completed').length;
    return Math.round((completed / contract.progressUpdates.length) * 100);
  };

  const handleDownloadImage = async (img) => {
    try {
      const res = await axios.get(`${backendBase}${img.path}`, { responseType: 'blob' });
      const name = img.originalName || 'progress-image.jpg';
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', name);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (e) {
      toast.error('Failed to download');
    }
  };

  return (
    <div className="space-y-6">
      {/* Progress Overview */}
      <div className="bg-white rounded-lg shadow p-6">
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-lg font-medium text-gray-900">Farming Progress Overview</h3>
          <div className="text-right">
            <div className="text-sm text-gray-600">
              {contract.progressUpdates?.filter(p => p.status === 'Completed').length || 0} of {contract.progressUpdates?.length || 0} stages completed
            </div>
            {(() => { const r = getRemainingTimeLabel(); return r ? (
              <div className={`inline-block mt-1 px-2 py-0.5 text-xs rounded border ${r.style}`}>
                {r.text}
              </div>
            ) : null; })()}
          </div>
        </div>
        
        {/* Progress Bar */}
        <div className="w-full bg-gray-200 rounded-full h-2 mb-4">
          <div 
            className="bg-green-600 h-2 rounded-full transition-all duration-300"
            style={{ width: `${calculateProgress()}%` }}
          ></div>
        </div>
        
        <div className="text-center text-sm text-gray-600">
          {calculateProgress()}% Complete
        </div>
      </div>

      {/* Progress Stages */}
      <div className="space-y-4">
        {contract.progressUpdates?.map((stage, index) => (
          <div key={stage.step} className="bg-white rounded-lg shadow border">
            <div 
              className="p-4 cursor-pointer hover:bg-gray-50 transition-colors"
              onClick={() => setExpandedStage(expandedStage === stage.step ? null : stage.step)}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <div className={`p-2 rounded-full ${getStatusColor(stage.status)}`}>
                    {getStatusIcon(stage.status)}
                  </div>
                  <div>
                    <h4 className="font-medium text-gray-900">
                      Step {stage.step}: {stage.title}
                    </h4>
                    <p className="text-sm text-gray-600">
                      Last updated: {new Date(stage.updatedAt || stage.date || Date.now()).toLocaleDateString()}
                    </p>
                  </div>
                </div>
                <div className="flex items-center space-x-2">
                  <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(stage.status)}`}>
                    {stage.status}
                  </span>
                </div>
              </div>
            </div>

            {/* Expanded Content */}
            {expandedStage === stage.step && (
              <div className="border-t p-4 space-y-4">
                {/* Description & Notes */}
                <div>
                  <h5 className="font-medium text-gray-900 mb-2">Details</h5>
                  {editingStage === stage.step ? (
                    <div className="space-y-3">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Status</label>
                        <select
                          value={editData.status}
                          onChange={(e) => setEditData(prev => ({ ...prev, status: e.target.value }))}
                          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
                        >
                          <option value="Pending">Pending</option>
                          <option value="In Progress">In Progress</option>
                          <option value="Completed">Completed</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
                        <textarea
                          value={editData.description}
                          onChange={(e) => setEditData(prev => ({ ...prev, description: e.target.value }))}
                          rows={3}
                          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
                          placeholder="Describe the progress..."
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Notes</label>
                        <textarea
                          value={editData.notes}
                          onChange={(e) => setEditData(prev => ({ ...prev, notes: e.target.value }))}
                          rows={2}
                          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
                          placeholder="Additional notes..."
                        />
                      </div>
                      <div className="flex space-x-2">
                        <button
                          onClick={() => handleSaveStage(stage.step)}
                          className="btn-primary text-sm"
                        >
                          <Save className="w-4 h-4 mr-1" />
                          Save
                        </button>
                        <button
                          onClick={() => {
                            setEditingStage(null);
                            setEditData({});
                          }}
                          className="btn-secondary text-sm"
                        >
                          <X className="w-4 h-4 mr-1" />
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {stage.description && (
                        <div>
                          <p className="text-sm font-medium text-gray-700 mb-1">Description:</p>
                          <p className="text-gray-700">{stage.description}</p>
                        </div>
                      )}
                      {stage.notes && (
                        <div>
                          <p className="text-sm font-medium text-gray-700 mb-1">Notes:</p>
                          <p className="text-gray-700">{stage.notes}</p>
                        </div>
                      )}
                      {!stage.description && !stage.notes && (
                        <p className="text-gray-500 text-sm">No details added yet.</p>
                      )}
                      {userRole === 'farmer' && (
                        <button
                          onClick={() => handleEditStage(stage)}
                          className="btn-outline text-sm"
                        >
                          <Edit className="w-4 h-4 mr-1" />
                          Edit
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Files Section */}
                <div>
                  <h5 className="font-medium text-gray-900 mb-2">Files & Documents</h5>
                  {stage.files && stage.files.length > 0 ? (
                    <div className="space-y-2">
                      {stage.files.map((file, fileIndex) => (
                        <div key={fileIndex} className="flex items-center justify-between p-2 bg-gray-50 rounded">
                          <div className="flex items-center space-x-2">
                            <FileText className="w-4 h-4 text-gray-400" />
                            <span className="text-sm text-gray-700">{file.originalName}</span>
                          </div>
                          <div className="flex items-center space-x-2">
                            <a
                              href={`${backendBase}${file.path}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-primary-600 hover:text-primary-800 text-sm"
                            >
                              View
                            </a>
                            {userRole === 'farmer' && (
                              <button
                                onClick={() => {
                                  // Delete file functionality
                                  toast.info('File deletion coming soon');
                                }}
                                className="text-red-600 hover:text-red-800"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-gray-500 text-sm">No files uploaded yet.</p>
                  )}
                  
                  {userRole === 'farmer' && (
                    <div className="mt-3">
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Upload Files
                      </label>
                      <input
                        type="file"
                        multiple
                        accept=".jpg,.jpeg,.png,.gif,.pdf,.doc,.docx"
                        onChange={(e) => handleFileUpload(stage.step, e.target.files)}
                        disabled={uploadingFiles[stage.step]}
                        className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-primary-50 file:text-primary-700 hover:file:bg-primary-100"
                      />
                      {uploadingFiles[stage.step] && (
                        <p className="text-sm text-gray-600 mt-1">Uploading...</p>
                      )}
                    </div>
                  )}
                </div>

                {/* Comments Section */}
                <div className="border-t pt-4">
                  <div className="flex items-center justify-between mb-2">
                    <h5 className="font-medium text-gray-900 flex items-center">
                      <MessageSquare className="w-4 h-4 mr-2" />
                      Comments & Approval
                    </h5>
                    <button
                      onClick={() => setShowComments(prev => ({ ...prev, [stage.step]: !prev[stage.step] }))}
                      className="text-sm text-primary-600 hover:text-primary-700"
                    >
                      {showComments[stage.step] ? 'Hide' : 'Show'} Comments
                    </button>
                  </div>
                  
                  {showComments[stage.step] && (
                    <div className="space-y-3">
                      {/* Existing Comments */}
                      {stage.comments && stage.comments.length > 0 ? (
                        <div className="space-y-2">
                          {stage.comments.map((comment, idx) => (
                            <div key={idx} className="bg-gray-50 p-3 rounded-lg">
                              <div className="flex items-start justify-between mb-1">
                                <div>
                                  <p className="text-sm font-medium text-gray-900 capitalize">
                                    {comment.role}
                                  </p>
                                  <p className="text-xs text-gray-500">
                                    {new Date(comment.createdAt).toLocaleString()}
                                  </p>
                                </div>
                                <div className="flex items-center space-x-2">
                                  {comment.approvalStatus === 'approved' && (
                                    <span className="text-xs text-green-600 flex items-center">
                                      <ThumbsUp className="w-3 h-3 mr-1" />
                                      Approved
                                    </span>
                                  )}
                                  {comment.approvalStatus === 'rejected' && (
                                    <span className="text-xs text-red-600 flex items-center">
                                      <ThumbsDown className="w-3 h-3 mr-1" />
                                      Rejected
                                    </span>
                                  )}
                                  {comment.approvalStatus === 'pending' && (
                                    <span className="text-xs text-yellow-600">Pending</span>
                                  )}
                                </div>
                              </div>
                              <p className="text-sm text-gray-700">{comment.comment}</p>
                              
                              {/* Approval buttons for landowner */}
                              {userRole === 'landowner' && comment.approvalStatus === 'pending' && (
                                <div className="flex space-x-2 mt-2">
                                  <button
                                    onClick={() => handleApproveReject(stage.step, comment._id || idx, 'approve')}
                                    className="text-xs px-2 py-1 bg-green-100 text-green-700 rounded hover:bg-green-200 flex items-center"
                                  >
                                    <ThumbsUp className="w-3 h-3 mr-1" />
                                    Approve
                                  </button>
                                  <button
                                    onClick={() => handleApproveReject(stage.step, comment._id || idx, 'reject')}
                                    className="text-xs px-2 py-1 bg-red-100 text-red-700 rounded hover:bg-red-200 flex items-center"
                                  >
                                    <ThumbsDown className="w-3 h-3 mr-1" />
                                    Reject
                                  </button>
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-gray-500 text-sm">No comments yet.</p>
                      )}
                      
                      {/* Add Comment */}
                      <div className="border-t pt-3">
                        <textarea
                          value={newComment[stage.step] || ''}
                          onChange={(e) => setNewComment(prev => ({ ...prev, [stage.step]: e.target.value }))}
                          placeholder="Add a comment..."
                          rows={2}
                          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500 text-sm text-black"
                        />
                        <button
                          onClick={() => handleAddComment(stage.step)}
                          disabled={!newComment[stage.step]?.trim()}
                          className="mt-2 px-3 py-1 bg-primary-600 text-white text-sm rounded hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          Add Comment
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

export default LandownerProgressUpdates;
