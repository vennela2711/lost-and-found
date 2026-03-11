
import React, { useState } from 'react';
import { MockDb } from '../services/mockDb';
import { GeminiService } from '../services/gemini';
import { ItemType, ItemStatus } from '../types';

interface SubmitReportProps {
  type: ItemType;
  onSuccess: () => void;
  onCancel: () => void;
}

export const SubmitReport: React.FC<SubmitReportProps> = ({ type, onSuccess, onCancel }) => {
  const [isLoading, setIsLoading] = useState(false);
  const [isTimeRange, setIsTimeRange] = useState(false);
  const user = MockDb.getCurrentUser();
  
  const getNowParts = () => {
    const now = new Date();
    const date = now.toISOString().split('T')[0];
    let h = now.getHours();
    const p = h >= 12 ? 'PM' : 'AM';
    h = h % 12 || 12;
    return {
      date,
      hour: h.toString().padStart(2, '0'),
      minute: now.getMinutes().toString().padStart(2, '0'),
      period: p
    };
  };

  const initialParts = getNowParts();

  const [formData, setFormData] = useState({
    title: '',
    description: '',
    category: 'Electronics',
    location: '',
    date: initialParts.date,
    hour: initialParts.hour,
    minute: initialParts.minute,
    period: initialParts.period,
    dateEnd: initialParts.date,
    hourEnd: initialParts.hour,
    minuteEnd: initialParts.minute,
    periodEnd: initialParts.period,
    imageUrl: '',
    contactName: user?.name || '',
    contactEmail: user?.email || '',
    handedOverTo: '',
  });
  
  const [errors, setErrors] = useState<Record<string, string>>({});

  const handleSetCurrentTime = (isEnd: boolean = false) => {
    const now = getNowParts();
    if (isEnd) {
      setFormData(prev => ({
        ...prev,
        dateEnd: now.date,
        hourEnd: now.hour,
        minuteEnd: now.minute,
        periodEnd: now.period
      }));
    } else {
      setFormData(prev => ({
        ...prev,
        date: now.date,
        hour: now.hour,
        minute: now.minute,
        period: now.period
      }));
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const value = e.target.type === 'checkbox' ? (e.target as HTMLInputElement).checked : e.target.value;
    setFormData({ ...formData, [e.target.name]: value });
    if (errors[e.target.name]) {
      setErrors(prev => ({ ...prev, [e.target.name]: '' }));
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setFormData({ ...formData, imageUrl: reader.result as string });
      };
      reader.readAsDataURL(file);
    }
  };

  const handleEnhance = async () => {
    if (!formData.description) {
        setErrors(prev => ({ ...prev, description: 'Please enter a description to enhance.' }));
        return;
    }
    setIsLoading(true);
    const enhanced = await GeminiService.enhanceDescription(formData.description);
    setFormData(prev => ({ ...prev, description: enhanced }));
    setIsLoading(false);
    setErrors(prev => ({ ...prev, description: '' }));
  };

  const validateForm = () => {
    const newErrors: Record<string, string> = {};
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!formData.title.trim()) newErrors.title = 'Title is required';
    if (!formData.location.trim()) newErrors.location = 'Location is required';
    if (!formData.date) newErrors.date = 'Date is required';
    if (!formData.description.trim()) newErrors.description = 'Description is required';
    if (!formData.contactName.trim()) newErrors.contactName = 'Name is required';
    if (!formData.contactEmail.trim() || !emailRegex.test(formData.contactEmail)) {
      newErrors.contactEmail = 'Valid email is required';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const parseToISO = (dateStr: string, hr: string, min: string, period: string) => {
    const [year, month, day] = dateStr.split('-').map(Number);
    let h = parseInt(hr);
    if (period === 'PM' && h < 12) h += 12;
    if (period === 'AM' && h === 12) h = 0;
    return new Date(year, month - 1, day, h, parseInt(min)).toISOString();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;

    setIsLoading(true);
    
    const finalDate = parseToISO(formData.date, formData.hour, formData.minute, formData.period);
    const finalDateEnd = isTimeRange 
      ? parseToISO(formData.dateEnd, formData.hourEnd, formData.minuteEnd, formData.periodEnd)
      : undefined;

    const initialStatus: ItemStatus = type === 'lost' ? 'pending_approval' : 'reported';

    setTimeout(() => {
      MockDb.addItem({
        type,
        title: formData.title,
        description: formData.description,
        category: formData.category,
        location: formData.location,
        date: finalDate,
        dateEnd: finalDateEnd,
        imageUrl: formData.imageUrl,
        status: initialStatus,
        contactName: formData.contactName,
        contactEmail: formData.contactEmail,
        handedOverTo: type === 'found' ? formData.handedOverTo : undefined
      });
      setIsLoading(false);
      
      if (type === 'lost') {
        alert("Report Submitted! Lost reports require admin acceptance before appearing publically.");
      }
      
      onSuccess();
    }, 1000);
  };

  const labelClass = "block text-[11px] font-black text-primary uppercase tracking-[0.2em] mb-3";
  const inputClass = (error?: string) => 
    `w-full rounded-xl shadow-sm p-3 border font-bold text-primary ${error ? 'border-red-500 bg-red-50' : 'border-slate-200 bg-white'} focus:ring-4 focus:ring-primary/5 focus:border-primary transition-all outline-none`;

  const renderTimeFields = (prefix: string = '') => {
    const dateField = prefix ? 'dateEnd' : 'date';
    const hourField = prefix ? 'hourEnd' : 'hour';
    const minuteField = prefix ? 'minuteEnd' : 'minute';
    const periodField = prefix ? 'periodEnd' : 'period';

    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <input
            name={dateField}
            type="date"
            className="w-full rounded-xl shadow-sm p-3 border border-slate-200 font-black text-primary outline-none focus:border-primary"
            value={(formData as any)[dateField]}
            onChange={handleChange}
          />
        </div>
        <div className="flex gap-2">
          <select 
            name={hourField} 
            className="flex-1 border-slate-200 rounded-xl shadow-sm p-3 border text-center font-black text-primary outline-none focus:border-primary"
            value={(formData as any)[hourField]}
            onChange={handleChange}
          >
            {Array.from({length: 12}, (_, i) => (i + 1).toString().padStart(2, '0')).map(h => (
              <option key={h} value={h}>{h}</option>
            ))}
          </select>
          <span className="flex items-center font-black text-primary/30">:</span>
          <select 
            name={minuteField} 
            className="flex-1 border-slate-200 rounded-xl shadow-sm p-3 border text-center font-black text-primary outline-none focus:border-primary"
            value={(formData as any)[minuteField]}
            onChange={handleChange}
          >
            {Array.from({length: 60}, (_, i) => i.toString().padStart(2, '0')).map(m => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>
          <select 
            name={periodField} 
            className="w-20 border-slate-200 rounded-xl shadow-sm p-3 border font-black text-secondary outline-none focus:border-primary"
            value={(formData as any)[periodField]}
            onChange={handleChange}
          >
            <option value="AM">AM</option>
            <option value="PM">PM</option>
          </select>
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-12">
      <div className="bg-white rounded-[2rem] shadow-2xl border border-gray-100 overflow-hidden">
        <div className={`px-10 py-10 ${type === 'lost' ? 'bg-red-600' : 'bg-green-600'} text-white relative overflow-hidden`}>
          <div className="absolute -right-8 -bottom-8 opacity-10 text-9xl">
            <i className={`fas ${type === 'lost' ? 'fa-search' : 'fa-hand-holding'}`}></i>
          </div>
          <h2 className="text-3xl font-black flex items-center relative z-10 tracking-tight">
            <i className={`fas ${type === 'lost' ? 'fa-magnifying-glass-plus' : 'fa-plus-circle'} mr-4 text-secondary`}></i>
            Report {type === 'lost' ? 'Lost' : 'Found'} Item
          </h2>
          <p className="text-white/80 text-xs mt-3 font-black relative z-10 uppercase tracking-[0.2em]">
            Institutional Recovery Protocol
          </p>
        </div>

        <form onSubmit={handleSubmit} className="p-10 space-y-8" noValidate>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="col-span-2">
              <label className={labelClass}>Item Title <span className="text-red-500 font-black">*</span></label>
              <input
                name="title"
                type="text"
                placeholder="e.g., Blue Hydro Flask with Stickers"
                className={inputClass(errors.title)}
                value={formData.title}
                onChange={handleChange}
              />
              {errors.title && <p className="mt-2 text-[10px] text-red-600 font-black uppercase tracking-widest">{errors.title}</p>}
            </div>

            <div className="md:col-span-1">
              <label className={labelClass}>Item Category</label>
              <select
                name="category"
                className="w-full border-slate-200 rounded-xl shadow-sm p-3 border font-black text-primary outline-none appearance-none bg-white"
                value={formData.category}
                onChange={handleChange}
              >
                <option>Electronics</option>
                <option>Clothing</option>
                <option>Wallets & Bags</option>
                <option>Keys & ID</option>
                <option>Books & Stationery</option>
                <option>Personal Accessories</option>
                <option>Other</option>
              </select>
            </div>

            {type === 'found' && (
              <div className="md:col-span-1">
                <label className={labelClass}>Handed Over To</label>
                <div className="relative">
                  <i className="fas fa-id-badge absolute left-4 top-1/2 -translate-y-1/2 text-primary/30"></i>
                  <input
                    name="handedOverTo"
                    type="text"
                    placeholder="e.g., Reception / Officer Name"
                    className={`${inputClass()} pl-10`}
                    value={formData.handedOverTo}
                    onChange={handleChange}
                  />
                </div>
              </div>
            )}

            <div className="md:col-span-2 bg-slate-50 p-8 rounded-[2rem] border border-slate-100 shadow-inner">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-8 gap-4">
                   <div>
                      <label className="block text-[11px] font-black text-primary uppercase tracking-[0.2em] mb-1">When was this {type}? <span className="text-red-500">*</span></label>
                   </div>
                   <div className="flex items-center gap-3 bg-white px-4 py-2 rounded-2xl border border-slate-200 shadow-sm">
                      <span className={`text-[9px] font-black uppercase tracking-widest transition-colors ${!isTimeRange ? 'text-primary' : 'text-slate-400'}`}>Exact</span>
                      <button 
                        type="button"
                        onClick={() => setIsTimeRange(!isTimeRange)}
                        className={`w-12 h-7 rounded-full p-1 transition-colors duration-300 ease-in-out relative ${isTimeRange ? 'bg-secondary' : 'bg-slate-200'}`}
                      >
                        <div className={`w-5 h-5 bg-white rounded-full shadow-md transform transition-transform duration-300 ease-in-out ${isTimeRange ? 'translate-x-5' : 'translate-x-0'}`}></div>
                      </button>
                      <span className={`text-[9px] font-black uppercase tracking-widest transition-colors ${isTimeRange ? 'text-primary' : 'text-slate-400'}`}>Range</span>
                   </div>
                </div>

                <div className="space-y-8">
                  <div>
                    <div className="flex justify-between items-center mb-4">
                      <span className="text-[9px] font-black text-primary/40 uppercase tracking-[0.3em]">{isTimeRange ? 'Start Time' : 'Occurrence Time'}</span>
                      <button type="button" onClick={() => handleSetCurrentTime(false)} className="text-[9px] font-black uppercase tracking-widest text-primary hover:text-secondary">
                        <i className="fas fa-clock mr-1"></i> Use Current
                      </button>
                    </div>
                    {renderTimeFields()}
                  </div>

                  {isTimeRange && (
                    <div className="pt-8 border-t border-slate-200">
                      <div className="flex justify-between items-center mb-4">
                        <span className="text-[9px] font-black text-primary/40 uppercase tracking-[0.3em]">End Time</span>
                        <button type="button" onClick={() => handleSetCurrentTime(true)} className="text-[9px] font-black uppercase tracking-widest text-primary hover:text-secondary">
                          <i className="fas fa-clock mr-1"></i> Use Current
                        </button>
                      </div>
                      {renderTimeFields('End')}
                    </div>
                  )}
                </div>
            </div>

            <div className="col-span-2">
              <label className={labelClass}>Precise Location <span className="text-red-500">*</span></label>
              <div className="relative">
                <i className="fas fa-map-pin absolute left-4 top-1/2 -translate-y-1/2 text-red-600"></i>
                <input
                    name="location"
                    type="text"
                    placeholder="e.g., Campus Library, Study Booth #14"
                    className={`${inputClass(errors.location)} pl-10`}
                    value={formData.location}
                    onChange={handleChange}
                />
              </div>
              {errors.location && <p className="mt-2 text-[10px] text-red-600 font-black uppercase tracking-widest">{errors.location}</p>}
            </div>

            <div className="col-span-2">
              <div className="flex justify-between items-center mb-3">
                <label className={labelClass}>Detailed Characteristics <span className="text-red-500">*</span></label>
                <button type="button" onClick={handleEnhance} disabled={isLoading} className="btn-animate text-[10px] font-black uppercase tracking-widest text-primary flex items-center bg-secondary/10 px-4 py-2 rounded-xl border border-secondary/20">
                  <i className="fas fa-magic mr-2 text-secondary"></i> Enhance with AI
                </button>
              </div>
              <textarea
                name="description"
                rows={4}
                placeholder="Serial numbers, colors, internal contents..."
                className={inputClass(errors.description)}
                value={formData.description}
                onChange={handleChange}
              />
              {errors.description && <p className="mt-2 text-[10px] text-red-600 font-black uppercase tracking-widest">{errors.description}</p>}
            </div>

            <div className="col-span-2">
              <label className={labelClass}>Photography (Optional)</label>
              <div className="mt-1 flex justify-center px-6 pt-12 pb-12 border-4 border-slate-100 border-dashed rounded-[2.5rem] hover:bg-slate-50 transition-all cursor-pointer relative">
                <div className="space-y-4 text-center">
                  {formData.imageUrl ? (
                    <div className="relative inline-block">
                        <img src={formData.imageUrl} alt="Preview" className="h-64 object-contain rounded-3xl shadow-2xl border-8 border-white" />
                        <button type="button" onClick={() => setFormData({...formData, imageUrl: ''})} className="absolute -top-5 -right-5 bg-red-600 text-white rounded-full p-3 w-12 h-12 shadow-xl border-4 border-white">
                            <i className="fas fa-times text-lg"></i>
                        </button>
                    </div>
                  ) : (
                    <>
                      <div className="w-24 h-24 bg-white rounded-[2rem] shadow-xl flex items-center justify-center mx-auto mb-4">
                        <i className="fas fa-camera text-primary text-4xl"></i>
                      </div>
                      <div className="text-primary">
                        <label className="cursor-pointer font-black text-secondary hover:underline text-sm uppercase tracking-widest">
                          <span>Click to upload evidence</span>
                          <input type="file" className="sr-only" accept="image/*" onChange={handleImageUpload} />
                        </label>
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="pt-10 border-t border-slate-100 grid grid-cols-1 md:grid-cols-2 gap-8">
              <div>
                <label className={labelClass}>Authorized Name</label>
                <input name="contactName" type="text" disabled={!!user} className={`${inputClass(errors.contactName)} ${user ? 'bg-slate-100 opacity-60' : ''}`} value={formData.contactName} onChange={handleChange} />
              </div>
              <div>
                <label className={labelClass}>Verified Email</label>
                <input name="contactEmail" type="email" disabled={!!user} className={`${inputClass(errors.contactEmail)} ${user ? 'bg-slate-100 opacity-60' : ''}`} value={formData.contactEmail} onChange={handleChange} />
              </div>
          </div>

          <div className="flex justify-end pt-12 space-x-6">
            <button type="button" onClick={onCancel} className="px-8 py-5 text-xs font-black uppercase tracking-[0.3em] text-primary/40 hover:text-primary">Cancel</button>
            <button type="submit" disabled={isLoading} className={`btn-animate px-14 py-5 rounded-2xl shadow-2xl text-xs font-black uppercase tracking-[0.3em] text-white ${isLoading ? 'bg-slate-400' : 'bg-primary hover:bg-slate-900 shadow-primary/30 animate-pulse-slow'}`}>
              {isLoading ? 'Processing...' : 'Raise Ticket'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
