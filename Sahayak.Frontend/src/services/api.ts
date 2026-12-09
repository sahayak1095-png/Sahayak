import { getCurrentFirebaseUser } from './firebaseAuth'
const rawApiBaseUrl = (import.meta.env.VITE_API_URL as string | undefined)?.trim() ?? '';
const defaultApiBaseUrl = import.meta.env.DEV ? 'http://localhost:4000' : 'https://api.saha-yak.in';
const normalizedApiBaseUrl = rawApiBaseUrl
  ? rawApiBaseUrl.replace(/\/+$|\/api$/, '')
  : defaultApiBaseUrl;
const API_BASE_URL = `${normalizedApiBaseUrl}/api`;

async function authHeaders() {
  const user = getCurrentFirebaseUser();
  if (!user) throw new Error('Please verify your mobile number and sign in first.');
  return { 'Content-Type': 'application/json', Authorization: `Bearer ${await user.getIdToken()}` };
}

export interface ServiceCategory {
  id: number;
  name: string;
  icon: string;
  items: string[];
}

export interface ServiceItem {
  id: number;
  name: string;
  categoryId: number;
  categoryName: string;
}

export interface AreaCoordinate {
  id: number;
  areaName: string;
  pinCode: string;
  latitude: number;
  longitude: number;
}

export interface ServiceRequest {
  id: number;
  firebaseUid?: string;
  assignedProviderFirebaseUid?: string | null;
  referenceId: string;
  name: string;
  phone: string;
  floor: string;
  building: string;
  street: string;
  area: string;
  city: string;
  pinCode: string;
  landmark: string;
  latitude?: number;
  longitude?: number;
  category: string;
  selectedServices: string[];
  preferredDate?: string;
  preferredTime?: string;
  notes?: string;
  status: string;
  paymentStatus?: string;
  bookingFeeAmount?: number;
  submittedAt: string;
  updatedAt: string;
}

export interface CreateServiceRequestDTO {
  name: string;
  phone: string;
  floor: string;
  building: string;
  street: string;
  area: string;
  city: string;
  pinCode: string;
  landmark?: string;
  latitude?: number;
  longitude?: number;
  category: string;
  selectedServices: string[];
  preferredDate?: string;
  preferredTime?: string;
  notes?: string;
}

export interface ServiceLog {
  id: number;
  personName: string;
  taskDescription: string;
  serviceType: string;
  createdAt: string;
}

export interface AdminStats {
  totalRequests: number;
  newRequests: number;
  contactedRequests: number;
  completedRequests: number;
}

// Categories API
export const categoriesAPI = {
  getAll: async (): Promise<ServiceCategory[]> => {
    const response = await fetch(`${API_BASE_URL}/categories`);
    if (!response.ok) throw new Error('Failed to fetch categories');
    const json = await response.json();
    if (Array.isArray(json)) return json;
    return (json && (json.data || json.categories || json.items)) ?? [];
  },

  getById: async (id: number): Promise<ServiceCategory> => {
    const response = await fetch(`${API_BASE_URL}/categories/${id}`);
    if (!response.ok) throw new Error('Failed to fetch category');
    return response.json();
  }
};

export const serviceItemsAPI = {
  getAll: async (search?: string, categoryId?: number): Promise<ServiceItem[]> => {
    const params = new URLSearchParams();
    if (search) params.append('search', search);
    if (categoryId) params.append('categoryId', categoryId.toString());

    const url = `${API_BASE_URL}/serviceitems${params.toString() ? `?${params.toString()}` : ''}`;
    const response = await fetch(url);
    if (!response.ok) throw new Error('Failed to fetch service items');
    return response.json();
  },

  getByCategoryId: async (categoryId: number): Promise<ServiceItem[]> => {
    const response = await fetch(`${API_BASE_URL}/serviceitems/category/${categoryId}`);
    if (!response.ok) throw new Error('Failed to fetch service items for category');
    return response.json();
  }
};

// Areas API
export const areasAPI = {
  getAll: async (): Promise<AreaCoordinate[]> => {
    const response = await fetch(`${API_BASE_URL}/areas`);
    if (!response.ok) throw new Error('Failed to fetch areas');
    const json = await response.json();
    if (Array.isArray(json)) return json;
    return (json && (json.data || json.areas)) ?? [];
  },

  getById: async (id: number): Promise<AreaCoordinate> => {
    const response = await fetch(`${API_BASE_URL}/areas/${id}`);
    if (!response.ok) throw new Error('Failed to fetch area');
    return response.json();
  }
};

// Requests API
export const requestsAPI = {
  create: async (data: CreateServiceRequestDTO): Promise<ServiceRequest> => {
    const response = await fetch(`${API_BASE_URL}/requests/create`, {
      method: 'POST',
      headers: await authHeaders(),
      body: JSON.stringify(data)
    });
    if (!response.ok) throw new Error('Failed to create request');
    return response.json();
  },

  getMine: async (): Promise<ServiceRequest[]> => {
    const response = await fetch(`${API_BASE_URL}/requests/mine`, { headers: await authHeaders() });
    if (!response.ok) throw new Error('Unable to load your service bookings.');
    return response.json();
  },

  getProviderMine: async (): Promise<ServiceRequest[]> => {
    const response = await fetch(`${API_BASE_URL}/requests/provider/mine`, { headers: await authHeaders() });
    if (!response.ok) throw new Error(response.status === 403 ? 'A service-provider role is required.' : 'Unable to load assigned jobs.');
    return response.json();
  },

  assignProvider: async (id: number, providerFirebaseUid: string): Promise<ServiceRequest> => {
    const response = await fetch(`${API_BASE_URL}/requests/${id}/assign`, {
      method: 'PUT', headers: await authHeaders(), body: JSON.stringify({ providerFirebaseUid })
    });
    if (!response.ok) throw new Error(response.status === 400 ? await response.text() : 'Unable to assign this job.');
    return response.json();
  },

  updateProviderStatus: async (id: number, status: 'In Progress' | 'Completed'): Promise<ServiceRequest> => {
    const response = await fetch(`${API_BASE_URL}/requests/${id}/provider-status`, {
      method: 'PUT', headers: await authHeaders(), body: JSON.stringify({ status })
    });
    if (!response.ok) throw new Error(response.status === 403 ? 'This job is not assigned to your account.' : 'Unable to update job status.');
    return response.json();
  },

  decideProviderBooking: async (id: number, decision: 'Accepted' | 'Rejected'): Promise<ServiceRequest> => {
    const response = await fetch(`${API_BASE_URL}/requests/${id}/provider-decision`, {
      method: 'PUT', headers: await authHeaders(), body: JSON.stringify({ decision })
    });
    if (!response.ok) throw new Error(await response.text() || 'Unable to update this booking.');
    return response.json();
  },

  getById: async (id: number): Promise<ServiceRequest> => {
    const response = await fetch(`${API_BASE_URL}/requests/${id}`, { headers: await authHeaders() });
    if (!response.ok) throw new Error('Failed to fetch request');
    return response.json();
  },

  getByReference: async (referenceId: string): Promise<ServiceRequest> => {
    const response = await fetch(`${API_BASE_URL}/requests/reference/${referenceId}`, { headers: await authHeaders() });
    if (!response.ok) throw new Error('Failed to fetch request');
    return response.json();
  },

  getAll: async (status?: string, search?: string): Promise<ServiceRequest[]> => {
    const params = new URLSearchParams();
    if (status && status !== 'All') params.append('status', status);
    if (search) params.append('search', search);
    
    const response = await fetch(`${API_BASE_URL}/requests/all?${params}`, { headers: await authHeaders() });
    if (!response.ok) throw new Error('Failed to fetch requests');
    return response.json();
  },

  updateStatus: async (id: number, status: string): Promise<ServiceRequest> => {
    const response = await fetch(`${API_BASE_URL}/requests/${id}/status`, {
      method: 'PUT',
      headers: await authHeaders(),
      body: JSON.stringify({ status })
    });
    if (!response.ok) throw new Error('Failed to update status');
    return response.json();
  },

  deleteRequest: async (id: number): Promise<void> => {
    const response = await fetch(`${API_BASE_URL}/requests/${id}`, {
      method: 'DELETE',
      headers: await authHeaders()
    });
    if (!response.ok) throw new Error('Failed to delete request');
  },

  delete: async (id: number): Promise<void> => {
    return requestsAPI.deleteRequest(id);
  },

  getStats: async (): Promise<AdminStats> => {
    const response = await fetch(`${API_BASE_URL}/requests/stats`, { headers: await authHeaders() });
    if (!response.ok) throw new Error('Failed to fetch stats');
    return response.json();
  }
};

// Logs API
export const logsAPI = {
  getRecent: async (count: number = 6): Promise<ServiceLog[]> => {
    const response = await fetch(`${API_BASE_URL}/logs/recent?count=${count}`);
    if (!response.ok) throw new Error('Failed to fetch logs');
    return response.json();
  }
};

// Admin API
export const adminServiceCatalogueAPI = {
  getAll: async (): Promise<AdminServiceCategory[]> => {
    const response = await fetch(`${API_BASE_URL}/categories/admin/list`, { headers: await authHeaders() });
    if (!response.ok) throw new Error(response.status === 403 ? 'Administrator access is required.' : 'Unable to load service catalogue.');
    return response.json();
  },
  createCategory: async (name: string, icon: string): Promise<AdminServiceCategory> => {
    const response = await fetch(`${API_BASE_URL}/categories`, { method: 'POST', headers: await authHeaders(), body: JSON.stringify({ name, icon }) });
    if (!response.ok) throw new Error(response.status === 409 ? 'This category already exists.' : 'Unable to create category.');
    return response.json();
  },
  updateCategory: async (id: number, name: string, icon: string): Promise<AdminServiceCategory> => {
    const response = await fetch(`${API_BASE_URL}/categories/${id}`, { method: 'PUT', headers: await authHeaders(), body: JSON.stringify({ name, icon }) });
    if (!response.ok) throw new Error(response.status === 409 ? 'This category name is already used.' : 'Unable to update category.');
    return response.json();
  },
  deleteCategory: async (id: number): Promise<void> => {
    const response = await fetch(`${API_BASE_URL}/categories/${id}`, { method: 'DELETE', headers: await authHeaders() });
    if (!response.ok) throw new Error('Unable to delete category.');
  },
  createItem: async (name: string, categoryId: number): Promise<{ id: number; name: string; categoryId: number; categoryName: string }> => {
    const response = await fetch(`${API_BASE_URL}/serviceitems`, { method: 'POST', headers: await authHeaders(), body: JSON.stringify({ name, categoryId }) });
    if (!response.ok) throw new Error(response.status === 409 ? 'This service already exists in that category.' : 'Unable to add service.');
    return response.json();
  },
  deleteItem: async (id: number): Promise<void> => {
    const response = await fetch(`${API_BASE_URL}/serviceitems/${id}`, { method: 'DELETE', headers: await authHeaders() });
    if (!response.ok) throw new Error('Unable to remove service.');
  }
};

export const adminConsoleAPI = {
  getUsers: async (search = '', role = 'All'): Promise<AdminConsoleUser[]> => {
    const params = new URLSearchParams();
    if (search) params.set('search', search);
    if (role && role !== 'All') params.set('role', role);
    const response = await fetch(`${API_BASE_URL}/admin-console/users?${params}`, { headers: await authHeaders() });
    if (!response.ok) throw new Error(response.status === 403 ? 'Administrator access is required.' : 'Unable to load users.');
    return response.json();
  },
  getReports: async (): Promise<AdminReportData> => {
    const response = await fetch(`${API_BASE_URL}/admin-console/reports`, { headers: await authHeaders() });
    if (!response.ok) throw new Error(response.status === 403 ? 'Administrator access is required.' : 'Unable to load reports.');
    return response.json();
  },
  getActivity: async (limit = 100): Promise<AdminActivityItem[]> => {
    const response = await fetch(`${API_BASE_URL}/admin-console/activity?limit=${limit}`, { headers: await authHeaders() });
    if (!response.ok) throw new Error(response.status === 403 ? 'Administrator access is required.' : 'Unable to load admin activity.');
    return response.json();
  }
};

export const adminAPI = {
  login: async (password: string): Promise<{ success: boolean; message: string; token?: string }> => {
    const response = await fetch(`${API_BASE_URL}/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password })
    });
    return response.json();
  },

  getStats: async (): Promise<AdminStats> => {
    const response = await fetch(`${API_BASE_URL}/admin/stats`);
    if (!response.ok) throw new Error('Failed to fetch admin stats');
    return response.json();
  }
};


export interface PropertyListing {
  id: number;
  referenceId: string;
  title: string;
  propertyType: string;
  listingType: string;
  description: string;
  price: number;
  landArea?: number | null;
  landAreaUnit?: string | null;
  city: string;
  locality: string;
  address: string;
  pinCode: string;
  contactPhone: string;
  imagesJson: string;
  status: string;
  createdAt: string;
}

export interface CreatePropertyListingDTO {
title: string;
  propertyType: string;
  listingType: string;
  description?: string;
  price: number;
  landArea?: number;
  landAreaUnit?: string;
  city: string;
  locality: string;
  address?: string;
  pinCode?: string;
  contactPhone: string;
  imageUrls?: string[];
}

export interface AdminPropertyEnquiry {
  id: number; propertyListingId: number; propertyTitle: string; propertyReference: string;
  ownerFirebaseUid: string; name: string; phone: string; message: string; status: string; createdAt: string;
}
export interface AdminPropertyVisit {
  id: number; propertyListingId: number; propertyTitle: string; propertyReference: string;
  ownerFirebaseUid: string; name: string; phone: string; preferredDate: string; preferredTime: string;
  adminAdjustedDate?: string | null; adminAdjustedTime?: string | null;
  confirmedDate?: string | null; confirmedTime?: string | null; meetupLocationUrl?: string | null;
  meetupInstructions?: string | null; paymentStatus: string; visitFeeAmount: number; adminRemarks?: string | null;
  propertyType: string; propertyCity: string; propertyLocality: string; propertyPrice: number;
  propertyArea?: number | null; propertyAreaUnit?: string | null; propertyImagesJson: string; propertyDescription: string;
  status: string; createdAt: string;
}

export interface AdminServiceCategory {
  id: number;
  name: string;
  icon: string;
  items: Array<{ id: number; name: string }>;
}

export interface AdminConsoleUser {
  id: number;
  firebaseUid: string;
  displayName: string;
  phone: string;
  roles: string[];
  createdAt: string;
  updatedAt: string;
  sellerStatus: string;
  sellerVerificationStatus: string;
}

export interface AdminReportData {
  generatedAt: string;
  users: { total: number; newThisMonth: number; customers: number; providers: number; sellers: number };
  serviceRequests: { total: number; statuses: Array<{ status: string; count: number }> };
  properties: { total: number; statuses: Array<{ status: string; count: number }> };
  propertyEnquiries: number;
  propertyVisits: number;
  providerVerificationPending: number;
  sellerVerificationPending: number;
}

export interface AdminActivityItem {
  id: number;
  actorFirebaseUid: string;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  createdAt: string;
}

export interface AdminMarketplaceAccount {
  id: number;
  firebaseUid: string;
  displayName: string;
  phone: string;
  roles?: string[];
  verificationStatus: string;
  status: string;
  listingCount?: number;
  primaryCategory?: string;
  serviceAreasJson?: string;
  bio?: string;
  isAvailable?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SavedAccountAddress { formattedAddress: string; houseNumber?: string; road?: string; neighbourhood?: string; suburb?: string; city: string; district?: string; state?: string; postcode?: string; country?: string; latitude?: number; longitude?: number; }

export const marketplaceAPI = {
  getAdminSellers: async (filters: { status?: string; search?: string } = {}): Promise<AdminMarketplaceAccount[]> => {
    const params = new URLSearchParams();
    if (filters.status) params.set('status', filters.status);
    if (filters.search) params.set('search', filters.search);
    const response = await fetch(`${API_BASE_URL}/marketplace/admin/sellers?${params}`, { headers: await authHeaders() });
    if (!response.ok) throw new Error(response.status === 403 ? 'Administrator access is required.' : 'Unable to load sellers.');
    return response.json();
  },
  moderateSeller: async (uid: string, data: { verificationStatus: string; status: string }) => {
    const response = await fetch(`${API_BASE_URL}/marketplace/admin/sellers/${encodeURIComponent(uid)}/moderation`, {
      method: 'PUT', headers: await authHeaders(), body: JSON.stringify(data)
    });
    if (!response.ok) throw new Error(response.status === 403 ? 'Administrator access is required.' : 'Unable to update seller account.');
    return response.json();
  },
  getAdminProviders: async (filters: { status?: string; search?: string; category?: string } = {}): Promise<AdminMarketplaceAccount[]> => {
    const params = new URLSearchParams();
    if (filters.status) params.set('status', filters.status);
    if (filters.search) params.set('search', filters.search);
    if (filters.category) params.set('category', filters.category);
    const response = await fetch(`${API_BASE_URL}/marketplace/admin/providers?${params}`, { headers: await authHeaders() });
    if (!response.ok) throw new Error(response.status === 403 ? 'Administrator access is required.' : 'Unable to load service providers.');
    return response.json();
  },
  moderateProvider: async (uid: string, data: { verificationStatus: string; status: string }) => {
    const response = await fetch(`${API_BASE_URL}/marketplace/admin/providers/${encodeURIComponent(uid)}/moderation`, {
      method: 'PUT', headers: await authHeaders(), body: JSON.stringify(data)
    });
    if (!response.ok) throw new Error(response.status === 403 ? 'Administrator access is required.' : 'Unable to update provider account.');
    return response.json();
  },
  getCategories: async (): Promise<Array<{ id: number; name: string; icon: string }>> => {
    const response = await fetch(`${API_BASE_URL}/marketplace/categories`);
    if (!response.ok) throw new Error('Failed to fetch marketplace categories');
    return response.json();
  },
  getMyProfile: async (): Promise<{ id: number; firebaseUid: string; phone: string; displayName: string; preferredLanguage: string; roles: string[]; savedAddress?: SavedAccountAddress | null }> => {
    const response = await fetch(`${API_BASE_URL}/marketplace/users/me`, { headers: await authHeaders() });
    if (response.status === 404) throw new Error('PROFILE_NOT_FOUND');
    if (!response.ok) throw new Error('Unable to load your account profile. Please try again.');
    return response.json();
  },
    saveMyAddress: async (data: SavedAccountAddress): Promise<{ savedAddress: SavedAccountAddress; updatedAt: string }> => {
    const response = await fetch(`${API_BASE_URL}/marketplace/users/me/address`, { method: 'PUT', headers: await authHeaders(), body: JSON.stringify(data) });
    if (!response.ok) throw new Error(response.status === 404 ? 'Create your account profile before saving an address.' : 'Unable to save your address to your account.');
    return response.json();
  },
  saveUser: async (data: { phone: string; displayName: string; preferredLanguage: string; roles: string[] }) => {
    const response = await fetch(`${API_BASE_URL}/marketplace/users`, {
      method: 'POST', headers: await authHeaders(), body: JSON.stringify(data)
    });
    if (!response.ok) throw new Error('Failed to save account profile');
    return response.json();
  },
  upsertProvider: async (data: { displayName: string; primaryCategory: string; serviceAreas: string[]; bio?: string }) => {
    const response = await fetch(`${API_BASE_URL}/marketplace/providers`, {
      method: 'POST', headers: await authHeaders(), body: JSON.stringify(data)
    });
    if (response.status === 403) throw new Error('Your account needs the Service Provider role. Add it from your dashboard first.');
    if (!response.ok) throw new Error('Unable to save provider profile');
    return response.json() as Promise<{ id: number; verificationStatus: string; status: string }>;
  },
  getMyProperties: async (): Promise<PropertyListing[]> => {
    const response = await fetch(`${API_BASE_URL}/marketplace/properties/mine`, { headers: await authHeaders() });
    if (!response.ok) throw new Error('Unable to load your property listings');
    return response.json();
  },
  getProperties: async (filters: { city?: string; type?: string; listingType?: string } = {}): Promise<PropertyListing[]> => {
    const params = new URLSearchParams();
    if (filters.city && filters.city !== 'All locations') params.set('city', filters.city);
    if (filters.type && filters.type !== 'All properties') params.set('type', filters.type);
    if (filters.listingType) params.set('listingType', filters.listingType);
    const response = await fetch(`${API_BASE_URL}/marketplace/properties?${params.toString()}`);
    if (!response.ok) throw new Error('Failed to fetch property listings');
    return response.json();
  },
  createProperty: async (data: CreatePropertyListingDTO) => {
    const response = await fetch(`${API_BASE_URL}/marketplace/properties`, {
      method: 'POST', headers: await authHeaders(), body: JSON.stringify(data)
    });
    if (response.status === 403) throw new Error('Your account needs the Seller or Agent role to list a property. Add it from your dashboard first.');
    if (!response.ok) throw new Error('Failed to submit property listing');
    return response.json();
  },
  createEnquiry: async (id: number, data: { firebaseUid: string; name: string; phone: string; message?: string }) => {
    const response = await fetch(`${API_BASE_URL}/marketplace/properties/${id}/enquiries`, {
      method: 'POST', headers: await authHeaders(), body: JSON.stringify(data)
    });
    if (!response.ok) throw new Error('Failed to submit property enquiry');
    return response.json();
  },
  requestVisit: async (id: number, data: { firebaseUid: string; name: string; phone: string; preferredDate: string; preferredTime: string }) => {
    const response = await fetch(`${API_BASE_URL}/marketplace/properties/${id}/visits`, {
      method: 'POST', headers: await authHeaders(), body: JSON.stringify(data)
    });
    if (!response.ok) throw new Error('Failed to request a property visit');
    return response.json();
  }
};

export async function uploadPropertyImage(file: File, onProgress?: (percent: number) => void): Promise<string> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    throw new Error('Use JPG, PNG or WebP photos.')
  }
  if (file.size <= 0 || file.size > 8 * 1024 * 1024) {
    throw new Error('Each photo must be 8 MB or smaller.')
  }

  const headers = await authHeaders()
  const ticketResponse = await fetch(`${API_BASE_URL}/storage/property-photo/upload-url`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ fileName: file.name, contentType: file.type, sizeBytes: file.size })
  })
  if (!ticketResponse.ok) {
    if (ticketResponse.status === 403) throw new Error('Your account needs the Seller or Agent role to upload property photos.')
    const detail = await ticketResponse.text()
    throw new Error(detail || 'Unable to prepare property photo upload.')
  }

  const ticket = await ticketResponse.json() as {
    uploadUrl: string
    publicUrl: string
    requiredHeaders: { contentType: string }
  }

  await new Promise<void>((resolve, reject) => {
    const request = new XMLHttpRequest()
    request.open('PUT', ticket.uploadUrl)
    request.setRequestHeader('Content-Type', ticket.requiredHeaders.contentType)
    request.upload.onprogress = event => {
      if (event.lengthComputable) onProgress?.(Math.round(event.loaded / event.total * 100))
    }
    request.onload = () => {
      if (request.status >= 200 && request.status < 300) resolve()
      else reject(new Error('Photo upload failed. Check the bucket CORS settings and try again.'))
    }
    request.onerror = () => reject(new Error('Photo upload could not reach storage. Check your connection and bucket CORS settings.'))
    request.onabort = () => reject(new Error('Photo upload was cancelled.'))
    request.send(file)
  })
  return ticket.publicUrl
}


export interface DashboardPropertyActivity {
  id: number;
  propertyListingId: number;
  propertyTitle: string;
  propertyReference: string;
  message?: string;
  name?: string;
  phone?: string;
  status: string;
  createdAt: string;
  preferredDate?: string;
  preferredTime?: string;
  adminAdjustedDate?: string | null;
  adminAdjustedTime?: string | null;
  confirmedDate?: string | null;
  confirmedTime?: string | null;
  meetupLocationUrl?: string | null;
  meetupInstructions?: string | null;
  paymentStatus?: string;
  visitFeeAmount?: number;
  adminRemarks?: string | null;
  propertyType?: string;
  propertyCity?: string;
  propertyLocality?: string;
  propertyPrice?: number;
  propertyArea?: number | null;
  propertyAreaUnit?: string | null;
  propertyImagesJson?: string;
  propertyDescription?: string;
}

export interface AdminPropertyListing {
  id: number;
  referenceId: string;
  title: string;
  propertyType: string;
  listingType: string;
  price: number;
  landArea?: number | null;
  landAreaUnit?: string | null;
  city: string;
  locality: string;
  status: string;
  createdAt: string;
  imagesJson: string;
  description: string;
  ownerName: string;
  ownerPhone: string;
}

async function dashboardGet<T>(path: string): Promise<T> {
  const response = await fetch(`${API_BASE_URL}/dashboard/${path}`, { headers: await authHeaders() });
  if (!response.ok) {
    if (response.status === 403) throw new Error('Administrator access is required.');
    if (response.status === 404) throw new Error('No dashboard profile is available yet.');
    throw new Error('Unable to load dashboard information.');
  }
  return response.json();
}

export const dashboardAPI = {
  getProviderProfile: () => dashboardGet<{ displayName: string; primaryCategory: string; serviceAreasJson: string; bio: string; verificationStatus: string; status: string; isAvailable: boolean }>('provider-profile'),
  setProviderAvailability: async (isAvailable: boolean): Promise<{ isAvailable: boolean; updatedAt: string }> => {
    const response = await fetch(`${API_BASE_URL}/dashboard/provider-availability`, {
      method: 'PUT', headers: await authHeaders(), body: JSON.stringify({ isAvailable })
    });
    if (!response.ok) throw new Error('Unable to update your availability.');
    return response.json();
  },
  getMyPropertyEnquiries: () => dashboardGet<DashboardPropertyActivity[]>('my-property-enquiries'),
  getMyPropertyVisits: () => dashboardGet<DashboardPropertyActivity[]>('my-property-visits'),
  getReceivedPropertyEnquiries: () => dashboardGet<DashboardPropertyActivity[]>('received-property-enquiries'),
  getReceivedPropertyVisits: () => dashboardGet<DashboardPropertyActivity[]>('received-property-visits'),
  getAdminProperties: () => dashboardGet<AdminPropertyListing[]>('admin/properties'),
  getAdminPropertyEnquiries: () => dashboardGet<AdminPropertyEnquiry[]>('admin/property-enquiries'),
  getAdminPropertyVisits: () => dashboardGet<AdminPropertyVisit[]>('admin/property-visits'),
  updateAdminPropertyEnquiryStatus: async (id: number, status: 'New' | 'Contacted' | 'Closed') => {
    const response = await fetch(`${API_BASE_URL}/dashboard/admin/property-enquiries/${id}/status`, { method: 'PUT', headers: await authHeaders(), body: JSON.stringify({ status }) });
    if (!response.ok) throw new Error('Unable to update property enquiry.');
    return response.json() as Promise<{ id: number; status: string }>;
  },
  updateAdminPropertyVisit: async (id: number, data: { name: string; phone: string; preferredDate: string; preferredTime: string; adminAdjustedDate?: string | null; adminAdjustedTime?: string | null; confirmedDate?: string | null; confirmedTime?: string; meetupLocationUrl?: string; meetupInstructions?: string; paymentStatus: 'AwaitingPayment' | 'Paid' | 'Rejected'; adminRemarks?: string; status: 'Requested' | 'AwaitingPayment' | 'Confirmed' | 'Rejected' | 'Cancelled' | 'Completed' }) => {
    const response = await fetch(`${API_BASE_URL}/dashboard/admin/property-visits/${id}`, { method: 'PUT', headers: await authHeaders(), body: JSON.stringify(data) });
    if (!response.ok) throw new Error(await response.text() || 'Unable to update property visit.');
    return response.json() as Promise<{ id: number; status: string; paymentStatus: string }>;
  },
  updateAdminPropertyVisitStatus: async (id: number, status: 'Requested' | 'Confirmed' | 'Completed' | 'Cancelled') => {
    const response = await fetch(`${API_BASE_URL}/dashboard/admin/property-visits/${id}/status`, { method: 'PUT', headers: await authHeaders(), body: JSON.stringify({ status }) });
    if (!response.ok) throw new Error('Unable to update property visit.');
    return response.json() as Promise<{ id: number; status: string }>;
  },
  moderateProperty: async (id: number, status: 'Published' | 'Rejected' | 'NeedsChanges') => {
    const response = await fetch(`${API_BASE_URL}/marketplace/properties/${id}/moderation`, {
      method: 'PUT', headers: await authHeaders(), body: JSON.stringify({ status })
    });
    if (!response.ok) throw new Error(response.status === 403 ? 'Administrator access is required.' : 'Unable to update property listing.');
    return response.json() as Promise<{ id: number; referenceId: string; status: string; updatedAt: string }>;
  }
};


export interface MarketplaceNotification {
  id: number;
  title: string;
  message: string;
  type: string;
  relatedEntityType?: string | null;
  relatedEntityId?: string | null;
  isRead: boolean;
  createdAt: string;
}

export const notificationsAPI = {
  getMine: async (): Promise<{ items: MarketplaceNotification[]; unreadCount: number }> => {
    const response = await fetch(`${API_BASE_URL}/notifications/mine?limit=50`, { headers: await authHeaders() });
    if (!response.ok) throw new Error('Unable to load notifications.');
    return response.json();
  },
  markRead: async (id: number): Promise<void> => {
    const response = await fetch(`${API_BASE_URL}/notifications/${id}/read`, { method: 'PUT', headers: await authHeaders() });
    if (!response.ok) throw new Error('Unable to update notification.');
  },
  markAllRead: async (): Promise<void> => {
    const response = await fetch(`${API_BASE_URL}/notifications/read-all`, { method: 'PUT', headers: await authHeaders() });
    if (!response.ok) throw new Error('Unable to update notifications.');
  }
};


export interface ProviderReview {
  id: number;
  serviceRequestId: number;
  providerFirebaseUid: string;
  rating: number;
  comment: string;
  createdAt: string;
}

export const reviewsAPI = {
  getMine: async (): Promise<ProviderReview[]> => {
    const response = await fetch(`${API_BASE_URL}/reviews/mine`, { headers: await authHeaders() });
    if (!response.ok) throw new Error('Unable to load your reviews.');
    return response.json();
  },
  submit: async (data: { serviceRequestId: number; rating: number; comment: string }): Promise<{ id: number; rating: number; comment: string; createdAt: string }> => {
    const response = await fetch(`${API_BASE_URL}/reviews`, { method: 'POST', headers: await authHeaders(), body: JSON.stringify(data) });
    if (response.status === 409) throw new Error('You have already reviewed this booking.');
    if (!response.ok) throw new Error(await response.text() || 'Unable to submit your review.');
    return response.json();
  },
  getProvider: async (providerUid: string): Promise<{ averageRating: number; reviewCount: number; reviews: Array<{ id: number; rating: number; comment: string; createdAt: string; reviewerName: string }> }> => {
    const response = await fetch(`${API_BASE_URL}/reviews/providers/${encodeURIComponent(providerUid)}`);
    if (!response.ok) throw new Error('Unable to load provider reviews.');
    return response.json();
  }
};


export interface SavedFavorite { id: number; itemType: 'Property' | 'Service'; itemId: string; createdAt: string }

export const favoritesAPI = {
  getMine: async (): Promise<SavedFavorite[]> => {
    const response = await fetch(`${API_BASE_URL}/favorites/mine`, { headers: await authHeaders() });
    if (!response.ok) throw new Error('Unable to load saved favourites.');
    return response.json();
  },
  save: async (itemType: 'Property' | 'Service', itemId: string | number): Promise<SavedFavorite> => {
    const response = await fetch(`${API_BASE_URL}/favorites`, {
      method: 'POST', headers: await authHeaders(), body: JSON.stringify({ itemType, itemId: String(itemId) })
    });
    if (!response.ok) throw new Error('Unable to save this favourite.');
    return response.json();
  },
  remove: async (itemType: 'Property' | 'Service', itemId: string | number): Promise<void> => {
    const params = new URLSearchParams({ itemType, itemId: String(itemId) });
    const response = await fetch(`${API_BASE_URL}/favorites?${params}`, { method: 'DELETE', headers: await authHeaders() });
    if (!response.ok) throw new Error('Unable to remove this favourite.');
  }
};


export interface ServicePaymentSummary {
  serviceRequestId: number;
  referenceId: string;
  status: string;
  paymentStatus: 'Unpaid' | 'Pending Verification' | 'Paid' | 'Refund Due' | 'Refunded' | 'Failed';
  amount?: number | null;
  method?: string | null;
  transactionReference?: string | null;
  updatedAt: string;
}

export interface AdminPaymentRecord extends ServicePaymentSummary {
  customerName: string;
  customerPhone: string;
  adminNote?: string | null;
}

export const paymentsAPI = {
  getMine: async (): Promise<ServicePaymentSummary[]> => {
    const response = await fetch(`${API_BASE_URL}/payments/mine`, { headers: await authHeaders() });
    if (!response.ok) throw new Error('Unable to load payment details.');
    return response.json();
  },
  getAdmin: async (status = 'All'): Promise<AdminPaymentRecord[]> => {
    const response = await fetch(`${API_BASE_URL}/payments/admin?status=${encodeURIComponent(status)}`, { headers: await authHeaders() });
    if (!response.ok) throw new Error(response.status === 403 ? 'Administrator access is required.' : 'Unable to load payment records.');
    return response.json();
  },
  updateAdmin: async (serviceRequestId: number, data: { status: string; amount?: number | null; method?: string; transactionReference?: string; adminNote?: string }): Promise<void> => {
    const response = await fetch(`${API_BASE_URL}/payments/admin/${serviceRequestId}`, { method: 'PUT', headers: await authHeaders(), body: JSON.stringify(data) });
    if (!response.ok) throw new Error(await response.text() || 'Unable to update payment record.');
  }
};


export interface LandBuyerRequirement {
  id: number; name: string; phone: string; propertyType: string; preferredLocation: string;
  budget: string; propertySize: string; purpose: string; additionalRequirements: string;
  status: 'New' | 'Contacted' | 'Property Shared' | 'Closed'; createdAt: string; updatedAt: string;
}

export const landBuyerRequirementsAPI = {
  create: async (data: { name: string; phone: string; propertyType: string; preferredLocation: string; budget?: string; propertySize?: string; purpose?: string; additionalRequirements?: string; website?: string }) => {
    const response = await fetch(`${API_BASE_URL}/land-requirements`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data)
    });
    if (!response.ok) throw new Error(await response.text() || 'Unable to submit your requirement. Please try again.');
    return response.json() as Promise<{ submitted: boolean; id?: number; createdAt?: string }>;
  },
  getAdmin: async (): Promise<LandBuyerRequirement[]> => {
    const response = await fetch(`${API_BASE_URL}/land-requirements/admin`, { headers: await authHeaders() });
    if (!response.ok) throw new Error(response.status === 403 ? 'Administrator access is required.' : 'Unable to load buyer requirements.');
    return response.json();
  },
  updateStatus: async (id: number, status: LandBuyerRequirement['status']) => {
    const response = await fetch(`${API_BASE_URL}/land-requirements/admin/${id}/status`, { method: 'PUT', headers: await authHeaders(), body: JSON.stringify({ status }) });
    if (!response.ok) throw new Error(await response.text() || 'Unable to update buyer requirement.');
    return response.json() as Promise<{ id: number; status: string; updatedAt: string }>;
  }
};
