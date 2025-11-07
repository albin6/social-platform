import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { toast } from 'sonner';
import { useAuth } from '@/context/AuthContext';
import { Loader2, User } from 'lucide-react';

const API_URL = process.env.REACT_APP_BACKEND_URL + '/api';

export const CompleteProfile = () => {
  const navigate = useNavigate();
  const { updateUser } = useAuth();
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    username: '',
    bio: '',
    profile_picture: ''
  });

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    
    try {
      const response = await axios.post(`${API_URL}/auth/complete-profile`, formData);
      toast.success(response.data.message);
      updateUser(response.data.user);
      navigate('/dashboard');
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to complete profile');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4" style={{ background: 'linear-gradient(135deg, #e0f7fa 0%, #b2ebf2 50%, #80deea 100%)' }}>
      <div className="w-full max-w-md backdrop-blur-xl bg-white/80 p-8 rounded-2xl shadow-2xl border border-white/50">
        <div className="text-center mb-8">
          <User className="w-12 h-12 mx-auto mb-3 text-cyan-600" />
          <h1 className="text-3xl font-bold" style={{ fontFamily: 'Space Grotesk, sans-serif', color: '#006064' }}>Complete Your Profile</h1>
          <p className="text-cyan-700 mt-2">Tell us more about yourself</p>
        </div>
        
        <form onSubmit={handleSubmit} className="space-y-5">
          <div data-testid="username-field">
            <Label htmlFor="username">Username</Label>
            <Input
              id="username"
              name="username"
              data-testid="username-input"
              required
              value={formData.username}
              onChange={handleChange}
              placeholder="Choose a unique username"
            />
          </div>
          
          <div data-testid="bio-field">
            <Label htmlFor="bio">Bio (Optional)</Label>
            <Textarea
              id="bio"
              name="bio"
              data-testid="bio-input"
              value={formData.bio}
              onChange={handleChange}
              placeholder="Tell others about yourself..."
              rows={4}
            />
          </div>
          
          <div data-testid="profile-picture-field">
            <Label htmlFor="profile_picture">Profile Picture URL (Optional)</Label>
            <Input
              id="profile_picture"
              name="profile_picture"
              data-testid="profile-picture-input"
              value={formData.profile_picture}
              onChange={handleChange}
              placeholder="https://example.com/your-photo.jpg"
            />
          </div>
          
          <Button
            type="submit"
            data-testid="complete-profile-button"
            disabled={loading}
            className="w-full bg-cyan-600 hover:bg-cyan-700 text-white font-semibold py-6 rounded-xl"
          >
            {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Complete Profile'}
          </Button>
        </form>
      </div>
    </div>
  );
};