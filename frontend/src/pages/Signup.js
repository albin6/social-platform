import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import { Loader2, UserPlus } from 'lucide-react';

const API_URL = process.env.REACT_APP_BACKEND_URL + '/api';

export const Signup = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    age: '',
    gender: '',
    email: '',
    password: '',
    confirmPassword: ''
  });

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (formData.password !== formData.confirmPassword) {
      toast.error('Passwords do not match');
      return;
    }

    setLoading(true);
    try {
      const response = await axios.post(`${API_URL}/auth/signup`, {
        name: formData.name,
        age: parseInt(formData.age),
        gender: formData.gender,
        email: formData.email,
        password: formData.password
      });
      
      toast.success(response.data.message);
      navigate('/verify-otp', { state: { email: formData.email } });
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Signup failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4" style={{ background: 'linear-gradient(135deg, #e0f7fa 0%, #b2ebf2 50%, #80deea 100%)' }}>
      <div className="w-full max-w-md backdrop-blur-xl bg-white/80 p-8 rounded-2xl shadow-2xl border border-white/50">
        <div className="text-center mb-8">
          <UserPlus className="w-12 h-12 mx-auto mb-3 text-cyan-600" />
          <h1 className="text-3xl font-bold" style={{ fontFamily: 'Space Grotesk, sans-serif', color: '#006064' }}>Create Account</h1>
          <p className="text-cyan-700 mt-2">Join our video call community</p>
        </div>
        
        <form onSubmit={handleSubmit} className="space-y-4">
          <div data-testid="signup-name-field">
            <Label htmlFor="name">Full Name</Label>
            <Input
              id="name"
              name="name"
              data-testid="signup-name-input"
              required
              value={formData.name}
              onChange={handleChange}
              placeholder="Enter your name"
            />
          </div>
          
          <div className="grid grid-cols-2 gap-4">
            <div data-testid="signup-age-field">
              <Label htmlFor="age">Age</Label>
              <Input
                id="age"
                name="age"
                type="number"
                data-testid="signup-age-input"
                required
                value={formData.age}
                onChange={handleChange}
                placeholder="21+"
              />
            </div>
            
            <div data-testid="signup-gender-field">
              <Label>Gender</Label>
              <Select value={formData.gender} onValueChange={(val) => setFormData({...formData, gender: val})}>
                <SelectTrigger data-testid="signup-gender-select">
                  <SelectValue placeholder="Select" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="male" data-testid="gender-male">Male</SelectItem>
                  <SelectItem value="female" data-testid="gender-female">Female</SelectItem>
                  <SelectItem value="other" data-testid="gender-other">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          
          <div data-testid="signup-email-field">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              name="email"
              type="email"
              data-testid="signup-email-input"
              required
              value={formData.email}
              onChange={handleChange}
              placeholder="you@example.com"
            />
          </div>
          
          <div data-testid="signup-password-field">
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              name="password"
              type="password"
              data-testid="signup-password-input"
              required
              value={formData.password}
              onChange={handleChange}
              placeholder="Min 8 chars, 1 uppercase, 1 digit"
            />
          </div>
          
          <div data-testid="signup-confirm-password-field">
            <Label htmlFor="confirmPassword">Confirm Password</Label>
            <Input
              id="confirmPassword"
              name="confirmPassword"
              type="password"
              data-testid="signup-confirm-password-input"
              required
              value={formData.confirmPassword}
              onChange={handleChange}
              placeholder="Re-enter password"
            />
          </div>
          
          <Button
            type="submit"
            data-testid="signup-submit-button"
            disabled={loading}
            className="w-full bg-cyan-600 hover:bg-cyan-700 text-white font-semibold py-6 rounded-xl"
          >
            {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Sign Up'}
          </Button>
        </form>
        
        <div className="mt-6 text-center">
          <p className="text-sm text-cyan-800">
            Already have an account?{' '}
            <button
              onClick={() => navigate('/login')}
              data-testid="goto-login-button"
              className="text-cyan-600 hover:underline font-semibold"
            >
              Log In
            </button>
          </p>
        </div>
      </div>
    </div>
  );
};