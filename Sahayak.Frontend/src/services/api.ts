import { getCurrentFirebaseUser } from './firebaseAuth'
const rawApiBaseUrl = (import.meta.env.VITE_API_URL as string | undefined)?.trim() ?? '';
const defaultApiBaseUrl = import.meta.env.DEV ? 'http://localhost:4000' : 'https://api.saha-yak.in';
const normalizedApiBaseUrl = rawApiBaseUrl
  ? rawApiBaseUrl.replace(/\/+$|\/api$/, '')
  : defaultApiBaseUrl;
const API_BASE_URL = `${normalizedApiBaseUrl}/api`;

async function fetchWithTimeout(input: RequestInfo | URL, init: RequestInit = {}, timeoutMs = 20000): Promise<Response> {
  const controller = new AbortController()
  const timeout = window.setTimeout(() => controller.abort(), timeoutMs)
  try {
    const response = await fetch(input, { ...init, signal: controller.signal })
    return response
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw new Error('The request is taking longer than expected. Please try again. Your details have not been cleared.')
    if (error instanceof TypeError) throw new Error('Could not reach Saha-yak. Check your internet connection and try again.')
    throw error
  } finally {
    window.clearTimeout(timeout)
  }
}

const ADMIN_TOKEN_KEY = 'sahayak-admin-token';
const ADMIN_TOKEN_EXPIRY_KEY = 'sahayak-admin-token-expires-at';

function getStoredAdminToken(): string | null {
  const token = localStorage.getItem(ADMIN_TOKEN_KEY);
  if (!token) return null;
  const expiry = localStorage.getItem(ADMIN_TOKEN_EXPIRY_KEY);
  if (expiry && Number.isFinite(Date.parse(expiry)) && Date.parse(expiry) <= Date.now()) {
    localStorage.removeItem(ADMIN_TOKEN_KEY);
    localStorage.removeItem(ADMIN_TOKEN_EXPIRY_KEY);
    return null;
  }
  return token;
}

async function authHeaders() {
  const adminToken = getStoredAdminToken();
  if (adminToken) return { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` };
  const user = getCurrentFirebaseUser();
  if (!user) throw new Error('Please verify your mobile number and sign in first.');
  return { 'Content-Type': 'application/json', Authorization: `Bearer ${await user.getIdToken()}` };
}

export interface LandBuyerRequirementInput { idempotencyKey: string; name:string; phone:string; whatsapp?:string; preferredLocation:string; landType:string; landArea?:string; landAreaUnit?:string; budget?:string; purpose?:string; notes?:string; website?:string }
export interface LandBuyerRequirementResult { id:number; referenceId:string; status:string; createdAt:string }
export interface LandBuyerRequirement {
  id: number; referenceId: string; name: string; phone: string; whatsApp: string;
  preferredLocation: string; landType: string; landArea: string; landAreaUnit: string;
  budget: string; purpose: string; notes: string; status: string; createdAt: string; updatedAt: string;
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

export const landBuyerRequirementsAPI = {
  create: async (data: LandBuyerRequirementInput): Promise<LandBuyerRequirementResult> => {
    const controller = new AbortController()
    const timeout = window.setTimeout(() => controller.abort(), 45000)
    try {
      const response = await fetch(`${API_BASE_URL}/land-buyer-requirements`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(data),
        signal: controller.signal
      })
      const body = await response.text()
      if (!response.ok) {
        let detail = body
        try { const parsed = JSON.parse(body); detail = parsed.detail || parsed.title || parsed.message || body } catch { /* Keep the API's plain-text validation message. */ }
        throw new Error(detail || `Enquiry could not be submitted (HTTP ${response.status}). Please try again.`)
      }
      try { return JSON.parse(body) as LandBuyerRequirementResult }
      catch { throw new Error('The server received a response we could not read. Please contact the Saha-yak team before submitting again.') }
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') throw new Error('The server is taking longer than expected. Please try again in a moment. Your form has not been cleared.')
      if (error instanceof TypeError) throw new Error('Could not reach Saha-yak. Check your internet connection and try again.')
      throw error
    } finally { window.clearTimeout(timeout) }
  },
  getAdmin: async (): Promise<LandBuyerRequirement[]> => {
    const response = await fetch(`${API_BASE_URL}/land-buyer-requirements/admin`, { headers: await authHeaders() });
    if (!response.ok) throw new Error(response.status === 403 ? 'Administrator access is required.' : 'Unable to load buyer enquiries.');
    return response.json();
  },
  updateAdminStatus: async (id: number, status: 'New' | 'Contacted' | 'Interested' | 'Closed'): Promise<void> => {
    const response = await fetch(`${API_BASE_URL}/land-buyer-requirements/admin/${id}/status`, {
      method: 'PUT', headers: await authHeaders(), body: JSON.stringify({ status })
    });
    if (!response.ok) throw new Error(response.status === 403 ? 'Administrator access is required.' : 'Unable to update enquiry status.');
  },
  removeAdmin: async (id: number): Promise<void> => {
    const response = await fetch(`${API_BASE_URL}/land-buyer-requirements/admin/${id}`, { method: 'DELETE', headers: await authHeaders() });
    if (!response.ok) throw new Error(await response.text() || 'Unable to delete buyer enquiry.');
  }

};


export interface AdminNotification {
  id: number; title: string; message: string; type: string;
  relatedEntityId?: number | null; referenceId?: string | null; isRead: boolean; createdAt: string;
}

export const adminNotificationsAPI = {
  get: async (): Promise<{ items: AdminNotification[]; unreadCount: number }> => {
    const response = await fetch(`${API_BASE_URL}/notifications/admin`, { headers: await authHeaders() });
    if (!response.ok) throw new Error(response.status === 403 ? 'Administrator access is required.' : 'Unable to load notifications.');
    return response.json();
  },
  markRead: async (id: number): Promise<void> => {
    const response = await fetch(`${API_BASE_URL}/notifications/admin/${id}/read`, { method: 'PUT', headers: await authHeaders() });
    if (!response.ok) throw new Error('Unable to update notification.');
  },
  markAllRead: async (): Promise<void> => {
    const response = await fetch(`${API_BASE_URL}/notifications/admin/read-all`, { method: 'PUT', headers: await authHeaders() });
    if (!response.ok) throw new Error('Unable to update notifications.');
  }
};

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
    const body = await response.text();
    if (!response.ok) {
      let detail = body;
      try { const parsed = JSON.parse(body); detail = parsed.detail || parsed.message || parsed.title || body; } catch { /* Keep plain-text API errors. */ }
      throw new Error(detail || `Failed to create request (HTTP ${response.status}). Please try again.`);
    }
    try { return JSON.parse(body) as ServiceRequest; }
    catch { throw new Error('The server response could not be read. Please contact Saha-yak before submitting again.'); }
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
  login: async (username: string, password: string): Promise<{ success: boolean; message?: string; token?: string; expiresAt?: string }> => {
    const response = await fetchWithTimeout(`${API_BASE_URL}/admin-auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password })
    }, 20000);
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.message || 'Admin sign-in failed. Please try again.');
    return result;
  },
  saveSession: (token: string, expiresAt?: string) => {
    localStorage.setItem(ADMIN_TOKEN_KEY, token);
    if (expiresAt) localStorage.setItem(ADMIN_TOKEN_EXPIRY_KEY, expiresAt);
  },
  logout: () => {
    localStorage.removeItem(ADMIN_TOKEN_KEY);
    localStorage.removeItem(ADMIN_TOKEN_EXPIRY_KEY);
  },
  isSignedIn: () => Boolean(getStoredAdminToken()),
  getStats: async (): Promise<AdminStats> => {
    const response = await fetch(`${API_BASE_URL}/admin/stats`, { headers: await authHeaders() });
    if (!response.ok) throw new Error('Failed to fetch admin stats');
    return response.json();
  }
};


export interface PropertyPaymentSettings { payeeName: string; upiId: string; qrImageUrl: string; unlockAmount: number; visitAmount: number }
export interface AdminPropertyPayment {
  id: number; propertyListingId: number; propertyTitle: string; propertyReference: string; propertyVisitId?: number | null;
  customerFirebaseUid: string; customerName: string; phone: string; purpose: 'Unlock' | 'Visit'; amount: number;
  upiTransactionReference: string; paymentScreenshotUrl: string; status: string; adminNote?: string | null; createdAt: string; updatedAt: string;
}

export interface PropertyVideoMedia { url: string; thumbnailUrl: string }

export interface PropertyListing {
  id: number;
  referenceId: string;
  title: string;
  propertyType: string;
  listingType: string;
  rentPeriod?: string | null;
  listedByType?: 'Owner' | 'Agent' | 'Admin' | string;
  description?: string | null;
  price?: number | null;
  isUnlocked?: boolean;
  unlockStatus?: string;
  landArea?: number | null;
  landAreaUnit?: string | null;
  city: string;
  locality: string;
  address?: string;
  pinCode?: string;
  contactPhone?: string;
  imagesJson: string;
  aiVisualizationImagesJson?: string;
  videosJson?: string;
  status: string;
  createdAt: string;
}

export interface CreatePropertyListingDTO {
title: string;
  propertyType: string;
  listingType: string;
  rentPeriod?: string;
  listedByType?: 'Owner' | 'Agent';
  description?: string;
  price: number;
  landArea?: number;
  landAreaUnit?: string;
  city: string;
  locality: string;
  address?: string;
  pinCode?: string;
  latitude?: number;
  longitude?: number;
  contactPhone: string;
  imageUrls?: string[];
  aiVisualizationImageUrls?: string[];
  videos?: PropertyVideoMedia[];
  status?: string;
}

export function formatPropertyArea(area?: number | null, unit?: string | null): string {
  if (area == null || !Number.isFinite(Number(area)) || Number(area) <= 0) return '';
  if (unit === 'acre-gunta') {
    const totalGuntas = Number(area);
    const acres = Math.floor(totalGuntas / 40);
    const guntas = Math.round((totalGuntas - acres * 40) * 1000) / 1000;
    return [acres ? `${acres} acre${acres === 1 ? '' : 's'}` : '', guntas ? `${guntas} gunta${guntas === 1 ? '' : 's'}` : ''].filter(Boolean).join(' ');
  }
  if (unit === 'cent') return `${area} cent${Number(area) === 1 ? '' : 's'}`;
  if (unit === 'dimensions') return `${Number(area).toLocaleString('en-IN')} sq. ft. (${(Number(area) / 435.6).toFixed(2)} cents)`;
  if (unit === 'sqft') return `${Number(area).toLocaleString('en-IN')} sq. ft.`;
  if (unit === 'acre') return `${area} acre${Number(area) === 1 ? '' : 's'}`;
  return `${area} ${unit || ''}`.trim();
}

export interface AdminPropertyEnquiry {
  id: number; propertyListingId: number; propertyTitle: string; propertyReference: string;
  ownerFirebaseUid: string; name: string; phone: string; message: string; status: string; createdAt: string;
}
export interface AdminPropertyVisit {
  id: number; propertyListingId: number; propertyTitle: string; propertyReference: string;
  ownerFirebaseUid: string; name: string; phone: string; preferredDate: string; preferredTime: string; status: string; paymentStatus: string;
  assignedAgentFirebaseUid?: string | null; assignedAgentName?: string | null;
  meetupLocation?: string | null; meetupMapUrl?: string | null; pickupInstructions?: string | null; meetupDate?: string | null; meetupTime?: string | null;
  createdAt: string;
}
export interface AdminPropertyAgent { firebaseUid: string; name: string; phone: string; }
export interface AgentPropertyVisit {
  id: number; propertyListingId: number; propertyTitle: string; propertyReference: string;
  name: string; phone?: string | null; isAssignedToMe: boolean; assignedAgentFirebaseUid?: string | null;
  preferredDate: string; preferredTime: string; status: string; paymentStatus: string;
  meetupLocation?: string | null; meetupMapUrl?: string | null; pickupInstructions?: string | null;
  meetupDate?: string | null; meetupTime?: string | null; createdAt: string;
}
export interface AgentPropertyUnlock {
  id: number; propertyListingId: number; propertyTitle: string; propertyReference: string;
  customerName: string; customerPhone: string | null; amount: number; status: string; createdAt: string;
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
    const response = await fetchWithTimeout(`${API_BASE_URL}/marketplace/users/me`, { headers: await authHeaders() }, 20000);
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
    const response = await fetchWithTimeout(`${API_BASE_URL}/marketplace/users`, {
      method: 'POST', headers: await authHeaders(), body: JSON.stringify(data)
    }, 20000);
    if (!response.ok) {
      const body = await response.text();
      let detail = body;
      try {
        const parsed = JSON.parse(body);
        detail = parsed.detail || parsed.message || parsed.title || body;
      } catch { /* Keep the API's plain-text validation message. */ }
      throw new Error(detail || `Failed to save account profile (HTTP ${response.status}).`);
    }
    return response.json();
  },
  applyProvider: async (data: { displayName: string; serviceAreas: string[]; services: string[] }) => {
    const response = await fetch(`${API_BASE_URL}/marketplace/providers/apply`, {
      method: 'POST', headers: await authHeaders(), body: JSON.stringify(data)
    });
    if (!response.ok) {
      const body = await response.text();
      let detail = body;
      try { const parsed = JSON.parse(body); detail = parsed.detail || parsed.message || parsed.title || body; } catch { /* Keep API validation message. */ }
      throw new Error(detail || 'Unable to submit provider application.');
    }
    return response.json() as Promise<{ id: number; verificationStatus: string; status: string }>;
  },
  upsertProvider: async (data: { displayName: string; primaryCategory: string; serviceAreas: string[]; bio?: string }) => {
    const response = await fetch(`${API_BASE_URL}/marketplace/providers`, {
      method: 'POST', headers: await authHeaders(), body: JSON.stringify(data)
    });
    if (response.status === 403) throw new Error('Your account needs the Service Provider role. Add it from your dashboard first.');
    if (!response.ok) throw new Error('Unable to save provider profile');
    return response.json() as Promise<{ id: number; verificationStatus: string; status: string }>;
  },
  getMyPropertyFavorites: async (): Promise<number[]> => {
    const response = await fetch(`${API_BASE_URL}/marketplace/properties/favorites`, { headers: await authHeaders() });
    if (!response.ok) throw new Error('Unable to load saved properties.');
    return response.json();
  },
  setPropertyFavorite: async (id: number, isFavorite: boolean): Promise<void> => {
    const response = await fetch(`${API_BASE_URL}/marketplace/properties/${id}/favorite`, { method: 'PUT', headers: await authHeaders(), body: JSON.stringify({ isFavorite }) });
    if (!response.ok) throw new Error('Unable to sync this saved property. Please try again.');
  },
  getMyProperties: async (): Promise<PropertyListing[]> => {
    const response = await fetch(`${API_BASE_URL}/marketplace/properties/mine`, { headers: await authHeaders() });
    if (!response.ok) throw new Error('Unable to load your property listings');
    return response.json();
  },
  getProperties: async (filters: { city?: string; type?: string; listingType?: string; minPrice?: number; maxPrice?: number } = {}): Promise<PropertyListing[]> => {
    const params = new URLSearchParams();
    if (filters.city && filters.city !== 'All locations') params.set('city', filters.city);
    if (filters.type && filters.type !== 'All properties') params.set('type', filters.type);
    if (filters.listingType) params.set('listingType', filters.listingType);
    if (filters.minPrice !== undefined) params.set('minPrice', String(filters.minPrice));
    if (filters.maxPrice !== undefined) params.set('maxPrice', String(filters.maxPrice));
    const userOrAdmin = getCurrentFirebaseUser() || getStoredAdminToken();
    const headers = userOrAdmin ? await authHeaders() : {};
    const response = await fetchWithTimeout(`${API_BASE_URL}/marketplace/properties?${params.toString()}`, { headers });
    if (!response.ok) throw new Error('Failed to fetch property listings');
    return response.json();
  },
  createProperty: async (data: CreatePropertyListingDTO & { idempotencyKey?: string }) => {
    const response = await fetchWithTimeout(`${API_BASE_URL}/marketplace/properties`, {
      method: 'POST', headers: await authHeaders(), body: JSON.stringify(data)
    });
    if (response.status === 403) { const body = await response.json().catch(() => null); throw new Error(body?.message || 'Only active, admin-verified Seller accounts can submit property listings.'); }
    if (!response.ok) throw new Error('Failed to submit property listing');
    return response.json();
  },
  createAdminProperty: async (data: CreatePropertyListingDTO) => {
    const response = await fetch(`${API_BASE_URL}/marketplace/admin/properties`, {
      method: 'POST', headers: await authHeaders(), body: JSON.stringify(data)
    });
    if (!response.ok) throw new Error(await response.text() || 'Unable to create property listing.');
    return response.json();
  },
  updateAdminProperty: async (id: number, data: CreatePropertyListingDTO) => {
    const response = await fetch(`${API_BASE_URL}/marketplace/admin/properties/${id}`, {
      method: 'PUT', headers: await authHeaders(), body: JSON.stringify(data)
    });
    if (!response.ok) throw new Error(await response.text() || 'Unable to update property listing.');
    return response.json();
  },
  getPropertyPaymentSettings: async (): Promise<PropertyPaymentSettings> => {
    const response = await fetchWithTimeout(`${API_BASE_URL}/marketplace/property-payment-settings`);
    if (!response.ok) throw new Error('Unable to load property payment details.');
    return response.json();
  },
  submitPropertyUnlock: async (id: number, data: { idempotencyKey: string; name: string; phone: string; upiTransactionReference: string; paymentScreenshotUrl: string }) => {
    const response = await fetchWithTimeout(`${API_BASE_URL}/marketplace/properties/${id}/unlock`, { method: 'POST', headers: await authHeaders(), body: JSON.stringify(data) });
    if (!response.ok) { const body = await response.json().catch(() => null); throw new Error(body?.message || body?.detail || 'Unable to submit property unlock payment.'); }
    return response.json() as Promise<{ id: number; status: string; isUnlocked: boolean }>;
  },
  uploadPropertyPaymentScreenshot: async (file: File): Promise<string> => {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size <= 0 || file.size > 5 * 1024 * 1024) throw new Error('Use a JPG, PNG or WebP screenshot up to 5 MB.');
    const ticketResponse = await fetchWithTimeout(`${API_BASE_URL}/storage/property-payment-proof/upload-url`, { method: 'POST', headers: await authHeaders(), body: JSON.stringify({ fileName: file.name, contentType: file.type, sizeBytes: file.size }) });
    if (!ticketResponse.ok) throw new Error(await ticketResponse.text() || 'Unable to prepare payment screenshot upload.');
    const ticket = await ticketResponse.json() as { uploadUrl: string; publicUrl: string; requiredHeaders: { contentType: string } };
    const uploaded = await fetchWithTimeout(ticket.uploadUrl, { method: 'PUT', headers: { 'Content-Type': ticket.requiredHeaders.contentType }, body: file }, 45000);
    if (!uploaded.ok) throw new Error('Payment screenshot upload failed.');
    return ticket.publicUrl;
  },
  getAdminPropertyPayments: async (): Promise<AdminPropertyPayment[]> => {
    const response = await fetchWithTimeout(`${API_BASE_URL}/marketplace/admin/property-payments`, { headers: await authHeaders() });
    if (!response.ok) throw new Error(response.status === 403 ? 'Administrator access is required.' : 'Unable to load property payments.');
    return response.json();
  },
  reviewAdminPropertyPayment: async (id: number, status: 'Approved' | 'Rejected', adminNote = '') => {
    const response = await fetchWithTimeout(`${API_BASE_URL}/marketplace/admin/property-payments/${id}`, { method: 'PUT', headers: await authHeaders(), body: JSON.stringify({ status, adminNote }) });
    if (!response.ok) throw new Error(await response.text() || 'Unable to review property payment.');
    return response.json() as Promise<{ id: number; status: string; adminNote?: string }>;
  },
  createEnquiry: async (id: number, data: { firebaseUid: string; name: string; phone: string; message?: string }) => {
    const response = await fetchWithTimeout(`${API_BASE_URL}/marketplace/properties/${id}/enquiries`, {
      method: 'POST', headers: await authHeaders(), body: JSON.stringify(data)
    });
    if (!response.ok) { const body = await response.json().catch(() => null); throw new Error(body?.detail || body?.message || 'Failed to submit property enquiry. Please try again.'); }
    return response.json();
  },
  requestVisit: async (id: number, data: { idempotencyKey: string; firebaseUid: string; name: string; phone: string; preferredDate: string; preferredTime: string; utcOffsetMinutes: number; upiTransactionReference: string; paymentScreenshotUrl: string }) => {
    const response = await fetchWithTimeout(`${API_BASE_URL}/marketplace/properties/${id}/visits`, {
      method: 'POST', headers: await authHeaders(), body: JSON.stringify(data)
    });
    if (!response.ok) { const body = await response.json().catch(() => null); throw new Error(body?.detail || body?.message || 'Failed to request a property visit. Please try again.'); }
    return response.json();
  }
};

async function optimizePropertyPhoto(file: File): Promise<File> {
  if (typeof createImageBitmap !== 'function') return file
  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file)
  } catch {
    return file
  }

  try {
    const maxDimension = 1600
    const scale = Math.min(1, maxDimension / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(bitmap.width * scale))
    canvas.height = Math.max(1, Math.round(bitmap.height * scale))
    const context = canvas.getContext('2d')
    if (!context) return file
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/webp', 0.78))
    if (!blob || blob.type !== 'image/webp' || blob.size >= file.size) return file
    const baseName = file.name.replace(/\.[^.]+$/, '') || 'property-photo'
    return new File([blob], `${baseName}.webp`, { type: 'image/webp', lastModified: file.lastModified })
  } finally {
    bitmap.close()
  }
}

export async function uploadPropertyImage(file: File, onProgress?: (percent: number) => void): Promise<string> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    throw new Error('Use JPG, PNG or WebP photos.')
  }
  if (file.size <= 0 || file.size > 8 * 1024 * 1024) {
    throw new Error('Each photo must be 8 MB or smaller.')
  }

  // Resize and convert photos before uploading so mobile connections send far fewer bytes.
  const uploadFile = await optimizePropertyPhoto(file)
  const headers = await authHeaders()
  const ticketResponse = await fetch(`${API_BASE_URL}/storage/property-photo/upload-url`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ fileName: uploadFile.name, contentType: uploadFile.type, sizeBytes: uploadFile.size })
  })
  if (!ticketResponse.ok) {
    if (ticketResponse.status === 403) throw new Error('Your account needs the Seller role to upload property photos.')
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
    request.send(uploadFile)
  })
  return ticket.publicUrl
}


export async function uploadProfilePhoto(file: File): Promise<string> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw new Error('Use JPG, PNG or WebP photos.')
  if (file.size <= 0 || file.size > 5 * 1024 * 1024) throw new Error('Profile photos must be 5 MB or smaller.')
  const headers = await authHeaders()
  const ticketResponse = await fetch(`${API_BASE_URL}/storage/profile-photo/upload-url`, {
    method: 'POST', headers,
    body: JSON.stringify({ fileName: file.name, contentType: file.type, sizeBytes: file.size })
  })
  if (!ticketResponse.ok) throw new Error(await ticketResponse.text() || 'Unable to prepare profile photo upload.')
  const ticket = await ticketResponse.json() as { uploadUrl: string; publicUrl: string; requiredHeaders: { contentType: string } }
  const uploaded = await fetch(ticket.uploadUrl, { method: 'PUT', headers: { 'Content-Type': ticket.requiredHeaders.contentType }, body: file })
  if (!uploaded.ok) throw new Error('Profile photo upload failed. Please try again.')
  return ticket.publicUrl
}

export async function createPropertyVideoThumbnail(file: File): Promise<File> {
  if (file.type !== 'video/mp4') throw new Error('Only MP4 videos are supported for property listings.')
  const sourceUrl = URL.createObjectURL(file)
  const video = document.createElement('video')
  video.muted = true
  video.playsInline = true
  video.preload = 'metadata'
  try {
    const loaded = new Promise<void>((resolve, reject) => {
      video.onloadeddata = () => resolve()
      video.onerror = () => reject(new Error('This video could not be previewed. Please use a standard MP4 video.'))
    })
    video.src = sourceUrl
    await loaded
    if (video.duration > 1) {
      const seeked = new Promise<void>((resolve, reject) => {
        video.onseeked = () => resolve()
        video.onerror = () => reject(new Error('Unable to extract a thumbnail from this video.'))
      })
      video.currentTime = Math.min(1, video.duration / 2)
      await seeked
    }
    const canvas = document.createElement('canvas')
    const scale = Math.min(1, 1280 / Math.max(video.videoWidth, video.videoHeight))
    canvas.width = Math.max(1, Math.round(video.videoWidth * scale))
    canvas.height = Math.max(1, Math.round(video.videoHeight * scale))
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Your browser could not create a video thumbnail.')
    context.drawImage(video, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/webp', 0.82))
    if (!blob) throw new Error('Unable to generate the video thumbnail.')
    return new File([blob], (file.name.replace(/\.[^.]+$/, '') || 'property-video') + '-thumbnail.webp', { type: 'image/webp' })
  } finally {
    video.removeAttribute('src')
    video.load()
    URL.revokeObjectURL(sourceUrl)
  }
}

export async function uploadPropertyVideo(file: File, onProgress?: (percent: number) => void): Promise<string> {
  if (file.type !== 'video/mp4' || !file.name.toLowerCase().endsWith('.mp4')) throw new Error('Only MP4 property videos are supported.')
  if (file.size <= 0 || file.size > 100 * 1024 * 1024) throw new Error('Each property video must be 100 MB or smaller.')
  const ticketResponse = await fetch(`${API_BASE_URL}/storage/property-video/upload-url`, {
    method: 'POST', headers: await authHeaders(),
    body: JSON.stringify({ fileName: file.name, contentType: file.type, sizeBytes: file.size })
  })
  if (!ticketResponse.ok) throw new Error(await ticketResponse.text() || 'Unable to prepare property video upload.')
  const ticket = await ticketResponse.json() as { uploadUrl: string; publicUrl: string; requiredHeaders: { contentType: string } }
  await new Promise<void>((resolve, reject) => {
    const request = new XMLHttpRequest()
    request.open('PUT', ticket.uploadUrl)
    request.setRequestHeader('Content-Type', ticket.requiredHeaders.contentType)
    request.upload.onprogress = event => { if (event.lengthComputable) onProgress?.(Math.round(event.loaded / event.total * 100)) }
    request.onload = () => request.status >= 200 && request.status < 300 ? resolve() : reject(new Error('Property video upload failed.'))
    request.onerror = () => reject(new Error('Property video upload could not reach storage.'))
    request.send(file)
  })
  return ticket.publicUrl
}

export interface AdminLandBuyerRequirement { id:number; referenceId:string; name:string; phone:string; whatsApp?:string; preferredLocation:string; landType:string; landArea?:string; landAreaUnit?:string; budget?:string; purpose?:string; notes?:string; status:string; createdAt:string }

export interface DashboardPropertyActivity {
  id: number;
  propertyListingId: number;
  propertyTitle: string;
  propertyReference: string;
  message?: string;
  name?: string;
  phone?: string;
  status: string;
  paymentStatus?: string;
  mapAddress?: string | null;
  mapLocality?: string | null;
  mapCity?: string | null;
  mapPinCode?: string | null;
  meetupLocation?: string | null;
  meetupMapUrl?: string | null;
  pickupInstructions?: string | null;
  meetupDate?: string | null;
  meetupTime?: string | null;
  createdAt: string;
  preferredDate?: string;
  preferredTime?: string;
}

export interface DashboardPropertyUnlock {
  id: number;
  propertyListingId: number;
  propertyTitle: string;
  propertyReference: string;
  amount: number;
  status: string;
  propertyType?: string | null;
  listingType?: string | null;
  listedByType?: string | null;
  price?: number | null;
  landArea?: number | null;
  landAreaUnit?: string | null;
  locality?: string | null;
  city?: string | null;
  address?: string | null;
  pinCode?: string | null;
  description?: string | null;
  contactPhone?: string | null;
  imagesJson?: string | null;
  videosJson?: string | null;
  adminNote?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminPropertyListing {
  id: number;
  referenceId: string;
  title: string;
  propertyType: string;
  listingType: string;
  rentPeriod?: string | null;
  listedByType?: string;
  price: number;
  landArea?: number | null;
  landAreaUnit?: string | null;
  city: string;
  locality: string;
  address?: string;
  pinCode?: string;
  latitude?: number | null;
  longitude?: number | null;
  contactPhone?: string;
  status: string;
  createdAt: string;
  imagesJson: string;
  aiVisualizationImagesJson?: string;
  videosJson?: string;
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
  getMyPropertyUnlocks: () => dashboardGet<DashboardPropertyUnlock[]>('my-property-unlocks'),
  getReceivedPropertyEnquiries: () => dashboardGet<DashboardPropertyActivity[]>('received-property-enquiries'),
  getReceivedPropertyVisits: () => dashboardGet<DashboardPropertyActivity[]>('received-property-visits'),
  getAdminPropertiesPage: async (filters: { page?: number; pageSize?: number; status?: string; search?: string } = {}): Promise<{ items: AdminPropertyListing[]; page: number; pageSize: number; totalCount: number; totalPages: number; statusCounts: Record<string, number> }> => { const params = new URLSearchParams(); if (filters.page) params.set('page', String(filters.page)); if (filters.pageSize) params.set('pageSize', String(filters.pageSize)); if (filters.status) params.set('status', filters.status); if (filters.search) params.set('search', filters.search); const response = await fetch(`${API_BASE_URL}/dashboard/admin/properties?${params}`, { headers: await authHeaders() }); if (!response.ok) throw new Error(response.status === 403 ? 'Administrator access is required.' : 'Unable to load property listings.'); return response.json(); },
  getAdminProperties: async (): Promise<AdminPropertyListing[]> => (await dashboardAPI.getAdminPropertiesPage({ page: 1, pageSize: 200, status: 'All' })).items,
  getAdminLandBuyerRequirements: async (): Promise<AdminLandBuyerRequirement[]> => { const response = await fetch(`${API_BASE_URL}/land-buyer-requirements/admin`, { headers: await authHeaders() }); if (!response.ok) throw new Error(response.status === 403 ? 'Administrator access is required.' : 'Unable to load land buyer requirements.'); return response.json(); },
  updateAdminLandBuyerRequirementStatus: async (id:number,status:'New'|'Contacted'|'Interested'|'Closed') => {
    const response = await fetch(`${API_BASE_URL}/land-buyer-requirements/admin/${id}/status`, {method:'PUT',headers:await authHeaders(),body:JSON.stringify({status})});
    if (!response.ok) throw new Error(response.status === 403 ? 'Administrator access is required.' : 'Unable to update land buyer requirement.');
    return response.json() as Promise<{id:number;status:string}>;
  },
  getAdminPropertyEnquiries: () => dashboardGet<AdminPropertyEnquiry[]>('admin/property-enquiries'),
  getAdminPropertyVisits: () => dashboardGet<AdminPropertyVisit[]>('admin/property-visits'),
  getAdminPropertyAgents: () => dashboardGet<AdminPropertyAgent[]>('admin/property-agents'),
  assignAdminPropertyVisit: async (id: number, agentFirebaseUid: string | null) => {
    const response = await fetch(`${API_BASE_URL}/dashboard/admin/property-visits/${id}/assignment`, { method: 'PUT', headers: await authHeaders(), body: JSON.stringify({ agentFirebaseUid }) });
    if (!response.ok) throw new Error(await response.text() || 'Unable to assign property visit.');
    return response.json() as Promise<{ id: number; assignedAgentFirebaseUid?: string | null; assignedAgentName?: string | null }>;
  },
  getAgentPropertyVisits: () => dashboardGet<AgentPropertyVisit[]>('agent/property-visits'),
  getAgentPropertyUnlocks: () => dashboardGet<AgentPropertyUnlock[]>('agent/property-unlocks'),
  updateAdminPropertyEnquiryStatus: async (id: number, status: 'New' | 'Contacted' | 'Closed') => {
    const response = await fetch(`${API_BASE_URL}/dashboard/admin/property-enquiries/${id}/status`, { method: 'PUT', headers: await authHeaders(), body: JSON.stringify({ status }) });
    if (!response.ok) throw new Error('Unable to update property enquiry.');
    return response.json() as Promise<{ id: number; status: string }>;
  },
  updateAdminPropertyVisitPaymentStatus: async (id: number, status: 'Payment Pending' | 'Payment Approved' | 'Payment Rejected') => {
    const response = await fetch(`${API_BASE_URL}/dashboard/admin/property-visits/${id}/payment-status`, { method: 'PUT', headers: await authHeaders(), body: JSON.stringify({ status }) });
    if (!response.ok) throw new Error('Unable to update property visit payment status.');
    return response.json() as Promise<{ id: number; paymentStatus: string }>;
  },
  updateAdminPropertyVisitCoordination: async (id: number, details: { meetupLocation: string; meetupMapUrl?: string; pickupInstructions: string; meetupDate: string; meetupTime: string }) => {
    const response = await fetch(`${API_BASE_URL}/dashboard/admin/property-visits/${id}/coordination`, { method: 'PUT', headers: await authHeaders(), body: JSON.stringify(details) });
    if (!response.ok) throw new Error(await response.text() || 'Unable to save meetup and pickup details.');
    return response.json() as Promise<{ id: number; meetupLocation: string; meetupMapUrl?: string; pickupInstructions: string; meetupDate: string; meetupTime: string }>;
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
  },
  removeAdminProperty: async (id: number): Promise<void> => {
    const response = await fetch(`${API_BASE_URL}/admin/records/property-listings/${id}`, { method: 'DELETE', headers: await authHeaders() });
    if (!response.ok) throw new Error(await response.text() || 'Unable to delete property listing.');
  },
  removeAdminPropertyEnquiry: async (id: number): Promise<void> => {
    const response = await fetch(`${API_BASE_URL}/admin/records/property-enquiries/${id}`, { method: 'DELETE', headers: await authHeaders() });
    if (!response.ok) throw new Error(await response.text() || 'Unable to delete property enquiry.');
  },
  removeAdminPropertyVisit: async (id: number): Promise<void> => {
    const response = await fetch(`${API_BASE_URL}/admin/records/property-visits/${id}`, { method: 'DELETE', headers: await authHeaders() });
    if (!response.ok) throw new Error(await response.text() || 'Unable to delete property visit.');
  }
};


export interface LiveUpdate {
  id: number; title: string; description: string; imageUrl?: string | null;
  linkUrl?: string | null; category: string; isPublished: boolean;
  publishedAt?: string | null; createdAt: string; updatedAt?: string;
}
export interface ManageLiveUpdateInput {
  title: string; description: string; imageUrl?: string; linkUrl?: string;
  category: string; isPublished: boolean;
}
export const liveUpdatesAPI = {
  getPublished: async (signal?: AbortSignal): Promise<LiveUpdate[]> => {
    const response = await fetch(`${API_BASE_URL}/live-updates`, { signal });
    if (!response.ok) throw new Error('Unable to load live updates.');
    return response.json();
  },
  getAdmin: async (): Promise<LiveUpdate[]> => {
    const response = await fetch(`${API_BASE_URL}/live-updates/admin`, { headers: await authHeaders() });
    if (!response.ok) throw new Error(response.status === 403 ? 'Administrator access is required.' : 'Unable to load live updates.');
    return response.json();
  },
  save: async (data: ManageLiveUpdateInput, id?: number): Promise<LiveUpdate> => {
    const response = await fetch(`${API_BASE_URL}/live-updates${id ? `/${id}` : ''}`, {
      method: id ? 'PUT' : 'POST', headers: await authHeaders(), body: JSON.stringify(data)
    });
    if (!response.ok) {
      const message = await response.text();
      throw new Error(message || (response.status === 403 ? 'Administrator access is required.' : 'Unable to save live update.'));
    }
    return response.json();
  },
  remove: async (id: number): Promise<void> => {
    const response = await fetch(`${API_BASE_URL}/live-updates/${id}`, { method: 'DELETE', headers: await authHeaders() });
    if (!response.ok) throw new Error(response.status === 403 ? 'Administrator access is required.' : 'Unable to delete live update.');
  }
};


export interface VisitorCheckIn {
  id: number
  name: string
  location: string
  locationPermissionStatus: string
  latitude?: number | null
  longitude?: number | null
  accuracyMeters?: number | null
  createdAt: string
}
export interface CreateVisitorCheckInInput {
  name: string
  location: string
}
export const visitorCheckInsAPI = {
  create: async (data: CreateVisitorCheckInInput): Promise<{ id: number; createdAt: string }> => {
    const controller = new AbortController()
    const timeoutId = window.setTimeout(() => controller.abort(), 15000)
    let response: Response
    try {
      response = await fetch(`${API_BASE_URL}/visitor-checkins`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(data),
        signal: controller.signal
      })
    } catch (error) {
      if (controller.signal.aborted) throw new Error('REQUEST_TIMEOUT')
      throw error
    } finally {
      window.clearTimeout(timeoutId)
    }
    if (!response.ok) {
      const body = await response.text()
      let message = body
      try { const parsed = JSON.parse(body); message = parsed.message || parsed.title || body } catch { /* Keep plain text response. */ }
      throw new Error(message || 'Unable to save visitor check-in.')
    }
    return response.json()
  },
  getAdmin: async (): Promise<VisitorCheckIn[]> => {
    const response = await fetch(`${API_BASE_URL}/visitor-checkins/admin?limit=500`, { headers: await authHeaders() })
    if (!response.ok) throw new Error(response.status === 403 ? 'Administrator access is required.' : 'Unable to load visitor check-ins.')
    return response.json()
  },
  removeAdmin: async (id: number): Promise<void> => {
    const response = await fetch(`${API_BASE_URL}/visitor-checkins/admin/${id}`, { method: 'DELETE', headers: await authHeaders() })
    if (!response.ok) throw new Error(response.status === 403 ? 'Administrator access is required.' : await response.text() || 'Unable to delete visitor check-in.')
  }
}


export interface FamousPlace {
  id: number; name: string; area: string; category: string; description: string; famousFor: string;
  kannadaDescription: string; kannadaFamousFor: string; detailedDescription: string; kannadaDetailedDescription: string; isVeryFamous: boolean; imagesJson: string; coverImageUrl: string;
  googleMapsUrl: string; status: string; sortOrder: number; createdAt: string; updatedAt: string;
}
export interface FamousPlaceInput {
  name: string; area: string; category: string; description: string; famousFor: string;
  kannadaDescription: string; kannadaFamousFor: string; detailedDescription: string; kannadaDetailedDescription: string; isVeryFamous: boolean; images: string[]; coverImageUrl: string;
  googleMapsUrl: string; publish: boolean; sortOrder: number;
}
export const famousPlacesAPI = {
  browse: async (): Promise<FamousPlace[]> => {
    const response = await fetchWithTimeout(`${API_BASE_URL}/famous-places`)
    if (!response.ok) throw new Error('Unable to load famous places.')
    return response.json()
  },
  getAdmin: async (): Promise<FamousPlace[]> => {
    const response = await fetchWithTimeout(`${API_BASE_URL}/famous-places/admin`, { headers: await authHeaders() })
    if (!response.ok) throw new Error(response.status === 403 ? 'Administrator access is required.' : 'Unable to load famous places.')
    return response.json()
  },
  saveAdmin: async (data: FamousPlaceInput, id?: number): Promise<FamousPlace> => {
    const response = await fetchWithTimeout(`${API_BASE_URL}/famous-places/admin${id ? `/${id}` : ''}`, {
      method: id ? 'PUT' : 'POST', headers: await authHeaders(), body: JSON.stringify(data)
    })
    if (!response.ok) throw new Error(await response.text() || 'Unable to save place.')
    return response.json()
  },
  removeAdmin: async (id: number): Promise<void> => {
    const response = await fetchWithTimeout(`${API_BASE_URL}/famous-places/admin/${id}`, { method: 'DELETE', headers: await authHeaders() })
    if (!response.ok) throw new Error(await response.text() || 'Unable to archive place.')
  },
  uploadImage: async (file: File): Promise<string> => {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw new Error('Use JPG, PNG or WebP images.')
    if (file.size <= 0 || file.size > 8 * 1024 * 1024) throw new Error('Each image must be 8 MB or smaller.')
    const ticketResponse = await fetchWithTimeout(`${API_BASE_URL}/storage/admin/places-media/upload-url`, {
      method: 'POST', headers: await authHeaders(),
      body: JSON.stringify({ fileName: file.name, contentType: file.type, sizeBytes: file.size })
    })
    if (!ticketResponse.ok) throw new Error(await ticketResponse.text() || 'Unable to prepare photo upload.')
    const ticket = await ticketResponse.json() as { uploadUrl: string; publicUrl: string; requiredHeaders: { contentType: string } }
    const uploaded = await fetchWithTimeout(ticket.uploadUrl, { method: 'PUT', headers: { 'Content-Type': ticket.requiredHeaders.contentType }, body: file }, 45000)
    if (!uploaded.ok) throw new Error('Photo upload failed.')
    return ticket.publicUrl
  }
}

export interface ResortAccommodationUnit {
  id: number; name: string; unitType: string; description: string;
  maxGuests: number; totalUnits: number; basePricePerNight: number; imagesJson: string;
}
export interface ResortListing {
  id: number; referenceId: string; name: string; accommodationType: string;
  description: string; city: string; locality: string; address: string;
  latitude?: number | null; longitude?: number | null; imagesJson: string; videosJson: string;
  amenitiesJson: string; customerVisibleFieldsJson?: string; googlePlaceId?: string; googleRating?: number | null;
  googleReviewCount?: number | null; advancePercentage: number; status?: string; units: ResortAccommodationUnit[];
}
export interface AdminResortInput {
  name: string; accommodationType: string; description: string; city: string; locality: string;
  address: string; latitude?: number; longitude?: number; googlePlaceId?: string;
  googleRating?: number; googleReviewCount?: number; advancePercentage: number; imageUrls: string[]; videoUrls: string[];
  amenities: string[]; customerVisibleFields: string[]; publish: boolean;
}
export const resortsAPI = {
  browse: async (filters: { city?: string; type?: string; search?: string } = {}): Promise<ResortListing[]> => {
    const params = new URLSearchParams()
    if (filters.city) params.set('city', filters.city)
    if (filters.type) params.set('type', filters.type)
    if (filters.search) params.set('search', filters.search)
    const response = await fetchWithTimeout(`${API_BASE_URL}/resorts?${params.toString()}`)
    if (!response.ok) throw new Error('Unable to load resorts and stays.')
    return response.json()
  },
  submitOwner: async (data: { name: string; accommodationType: string; description: string; city: string; locality: string; address: string; imageUrls: string[]; amenities: string[]; advancePercentage: number }): Promise<{ id: number; referenceId: string; status: string }> => {
    const response = await fetchWithTimeout(`${API_BASE_URL}/resorts`, { method: 'POST', headers: await authHeaders(), body: JSON.stringify(data) })
    if (!response.ok) throw new Error(await response.text() || 'Unable to submit resort for review.')
    return response.json()
  },
  uploadOwnerMedia: async (file: File): Promise<string> => {
    if (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size <= 0 || file.size > 8 * 1024 * 1024) throw new Error('Use JPG, PNG or WebP photos up to 8 MB.')
    const ticketResponse = await fetch(`${API_BASE_URL}/storage/resort-media/upload-url`, { method: 'POST', headers: await authHeaders(), body: JSON.stringify({ fileName: file.name, contentType: file.type, sizeBytes: file.size }) })
    if (!ticketResponse.ok) throw new Error(await ticketResponse.text() || 'Unable to prepare photo upload.')
    const ticket = await ticketResponse.json() as { uploadUrl: string; publicUrl: string; requiredHeaders: { contentType: string } }
    const uploaded = await fetch(ticket.uploadUrl, { method: 'PUT', headers: { 'Content-Type': ticket.requiredHeaders.contentType }, body: file })
    if (!uploaded.ok) throw new Error('Photo upload failed.')
    return ticket.publicUrl
  },
  addOwnerUnit: async (id: number, data: { name: string; unitType: string; description: string; maxGuests: number; totalUnits: number; basePricePerNight: number; imageUrls: string[] }) => {
    const response = await fetchWithTimeout(`${API_BASE_URL}/resorts/${id}/units`, { method: 'POST', headers: await authHeaders(), body: JSON.stringify(data) })
    if (!response.ok) throw new Error(await response.text() || 'Unable to add room details.')
    return response.json()
  },
  getAdmin: async (): Promise<ResortListing[]> => {
    const response = await fetch(`${API_BASE_URL}/resorts/admin`, { headers: await authHeaders() })
    if (!response.ok) throw new Error(response.status === 403 ? 'Administrator access is required.' : 'Unable to load resort directory.')
    return response.json()
  },
  saveAdmin: async (data: AdminResortInput, id?: number): Promise<{ id: number; referenceId: string; status: string }> => {
    const response = await fetch(`${API_BASE_URL}/resorts/admin${id ? `/${id}` : ''}`, {
      method: id ? 'PUT' : 'POST', headers: await authHeaders(), body: JSON.stringify(data)
    })
    if (!response.ok) throw new Error(await response.text() || 'Unable to save resort.')
    return response.json()
  },
  removeAdmin: async (id: number): Promise<void> => {
    const response = await fetch(`${API_BASE_URL}/resorts/admin/${id}`, { method: 'DELETE', headers: await authHeaders() })
    if (!response.ok) throw new Error(response.status === 403 ? 'Administrator access is required.' : 'Unable to delete resort.')
  },
  addAdminUnit: async (id: number, data: { name: string; unitType: string; description: string; maxGuests: number; totalUnits: number; basePricePerNight: number; imageUrls: string[] }) => {
    const response = await fetch(`${API_BASE_URL}/resorts/admin/${id}/units`, { method: 'POST', headers: await authHeaders(), body: JSON.stringify(data) })
    if (!response.ok) throw new Error(await response.text() || 'Unable to add accommodation.')
    return response.json()
  },
  moderateAdmin: async (id: number, status: 'Published' | 'Rejected' | 'NeedsChanges'): Promise<void> => {
    const response = await fetch(`${API_BASE_URL}/resorts/admin/${id}/moderation`, { method: 'PUT', headers: await authHeaders(), body: JSON.stringify({ status }) })
    if (!response.ok) throw new Error(await response.text() || 'Unable to update resort approval status.')
  },
  updateAdminUnit: async (id: number, unitId: number, data: { name: string; unitType: string; description: string; maxGuests: number; totalUnits: number; basePricePerNight: number; imageUrls: string[] }) => {
    const response = await fetch(`${API_BASE_URL}/resorts/admin/${id}/units/${unitId}`, { method: 'PUT', headers: await authHeaders(), body: JSON.stringify(data) })
    if (!response.ok) throw new Error(await response.text() || 'Unable to update accommodation.')
    return response.json()
  },
  removeAdminUnit: async (id: number, unitId: number): Promise<void> => {
    const response = await fetch(`${API_BASE_URL}/resorts/admin/${id}/units/${unitId}`, { method: 'DELETE', headers: await authHeaders() })
    if (!response.ok) throw new Error(await response.text() || 'Unable to delete accommodation.')
  },
  uploadAdminMedia: async (file: File, onProgress?: (percent: number) => void): Promise<string> => {
    const image = ['image/jpeg', 'image/png', 'image/webp'].includes(file.type)
    const video = ['video/mp4', 'video/webm'].includes(file.type)
    if (!image && !video) throw new Error('Use JPG, PNG, WebP, MP4 or WebM files.')
    const maxSize = image ? 8 * 1024 * 1024 : 100 * 1024 * 1024
    if (file.size <= 0 || file.size > maxSize) throw new Error(image ? 'Each image must be 8 MB or smaller.' : 'Each video must be 100 MB or smaller.')
    const ticketResponse = await fetch(`${API_BASE_URL}/storage/admin/resort-media/upload-url`, {
      method: 'POST', headers: await authHeaders(),
      body: JSON.stringify({ fileName: file.name, contentType: file.type, sizeBytes: file.size })
    })
    if (!ticketResponse.ok) throw new Error(await ticketResponse.text() || 'Unable to prepare resort media upload.')
    const ticket = await ticketResponse.json() as { uploadUrl: string; publicUrl: string; requiredHeaders: { contentType: string } }
    await new Promise<void>((resolve, reject) => {
      const request = new XMLHttpRequest()
      request.open('PUT', ticket.uploadUrl)
      request.setRequestHeader('Content-Type', ticket.requiredHeaders.contentType)
      request.upload.onprogress = event => { if (event.lengthComputable) onProgress?.(Math.round(event.loaded / event.total * 100)) }
      request.onload = () => request.status >= 200 && request.status < 300 ? resolve() : reject(new Error('Resort media upload failed.'))
      request.onerror = () => reject(new Error('Resort media upload could not reach storage.'))
      request.send(file)
    })
    return ticket.publicUrl
  }
}


export interface ResortBooking {
  id: number; referenceId: string; firebaseUid: string; resortListingId: number; accommodationUnitId: number;
  resortName: string; unitName: string; customerName: string; phone: string; checkIn: string; checkOut: string;
  nights: number; quantity: number; adults: number; children: number; unitPricePerNight: number;
  totalAmount: number; advancePercentageSnapshot: number; advanceAmount: number; balanceAmount: number;
  upiTransactionReference?: string | null; paymentScreenshotUrl?: string | null;
  bookingStatus: string; paymentStatus: string; adminNote?: string | null; createdAt: string; updatedAt: string;
}
export interface ResortPaymentSettings { payeeName: string; upiId: string; qrImageUrl: string; }
export const resortBookingsAPI = {
  paymentSettings: async (): Promise<ResortPaymentSettings> => {
    const response = await fetchWithTimeout(`${API_BASE_URL}/resort-bookings/payment-settings`)
    if (!response.ok) throw new Error('Unable to load resort payment settings.')
    return response.json()
  },
  savePaymentSettings: async (data: ResortPaymentSettings): Promise<ResortPaymentSettings> => {
    const response = await fetch(`${API_BASE_URL}/resort-bookings/payment-settings`, { method: 'PUT', headers: await authHeaders(), body: JSON.stringify(data) })
    if (!response.ok) throw new Error(await response.text() || 'Unable to save payment settings.')
    return response.json()
  },
  create: async (data: { resortListingId: number; accommodationUnitId: number; customerName: string; phone: string; checkIn: string; checkOut: string; quantity: number; adults: number; children: number }): Promise<ResortBooking> => {
    const response = await fetchWithTimeout(`${API_BASE_URL}/resort-bookings`, { method: 'POST', headers: await authHeaders(), body: JSON.stringify(data) })
    if (!response.ok) throw new Error(await response.text() || 'Unable to create booking.')
    return response.json()
  },
  submitPayment: async (id: number, data: { upiTransactionReference: string; paymentScreenshotUrl?: string }): Promise<ResortBooking> => {
    const response = await fetchWithTimeout(`${API_BASE_URL}/resort-bookings/${id}/payment`, { method: 'POST', headers: await authHeaders(), body: JSON.stringify(data) })
    if (!response.ok) throw new Error(await response.text() || 'Unable to submit payment.')
    return response.json()
  },
  uploadPaymentScreenshot: async (file: File): Promise<string> => {
    if (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size <= 0 || file.size > 5 * 1024 * 1024) throw new Error('Use a JPG, PNG or WebP screenshot up to 5 MB.')
    const ticketResponse = await fetch(`${API_BASE_URL}/storage/resort-payment-proof/upload-url`, { method: 'POST', headers: await authHeaders(), body: JSON.stringify({ fileName: file.name, contentType: file.type, sizeBytes: file.size }) })
    if (!ticketResponse.ok) throw new Error(await ticketResponse.text() || 'Unable to prepare screenshot upload.')
    const ticket = await ticketResponse.json() as { uploadUrl: string; publicUrl: string; requiredHeaders: { contentType: string } }
    const uploaded = await fetch(ticket.uploadUrl, { method: 'PUT', headers: { 'Content-Type': ticket.requiredHeaders.contentType }, body: file })
    if (!uploaded.ok) throw new Error('Payment screenshot upload failed.')
    return ticket.publicUrl
  },
  cancel: async (id: number): Promise<ResortBooking> => {
    const response = await fetch(`${API_BASE_URL}/resort-bookings/${id}/cancel`, { method: 'POST', headers: await authHeaders() })
    if (!response.ok) throw new Error(await response.text() || 'Unable to cancel resort booking.')
    return response.json()
  },
  getMine: async (): Promise<ResortBooking[]> => {
    const response = await fetch(`${API_BASE_URL}/resort-bookings/mine`, { headers: await authHeaders() })
    if (!response.ok) throw new Error('Unable to load your resort bookings.')
    return response.json()
  },
  getAdmin: async (): Promise<ResortBooking[]> => {
    const response = await fetch(`${API_BASE_URL}/resort-bookings/admin`, { headers: await authHeaders() })
    if (!response.ok) throw new Error(response.status === 403 ? 'Administrator access is required.' : 'Unable to load resort bookings.')
    return response.json()
  },
  verifyAdmin: async (id: number, status: 'Payment Confirmed' | 'Payment Rejected', reason?: string): Promise<ResortBooking> => {
    const response = await fetch(`${API_BASE_URL}/resort-bookings/admin/${id}/payment`, { method: 'PUT', headers: await authHeaders(), body: JSON.stringify({ status, reason }) })
    if (!response.ok) throw new Error(await response.text() || 'Unable to verify resort payment.')
    return response.json()
  }
}

export interface ResortEnquiry {
  id: number; referenceId: string; resortListingId: number; resortName: string;
  name: string; phone: string; checkIn: string; checkOut: string; adults: number;
  children: number; rooms: number; roomPreference: string; budget: string;
  message: string; status: string; createdAt: string; updatedAt: string;
}
export interface CreateResortEnquiry {
  resortListingId: number; name: string; phone: string; checkIn: string; checkOut: string;
  adults: number; children: number; rooms: number; roomPreference: string;
  budget?: string; message?: string;
}
export const resortEnquiriesAPI = {
  create: async (data: CreateResortEnquiry): Promise<Pick<ResortEnquiry, 'id' | 'referenceId' | 'status' | 'createdAt'>> => {
    const response = await fetchWithTimeout(`${API_BASE_URL}/resorts/enquiries`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(data)
    });
    if (!response.ok) throw new Error(await response.text() || 'Unable to submit resort enquiry.');
    return response.json();
  },
  getAdmin: async (): Promise<ResortEnquiry[]> => {
    const response = await fetch(`${API_BASE_URL}/resorts/enquiries/admin`, { headers: await authHeaders() });
    if (!response.ok) throw new Error(response.status === 403 ? 'Administrator access is required.' : 'Unable to load resort enquiries.');
    return response.json();
  },
  updateAdmin: async (id: number, status: string): Promise<ResortEnquiry> => {
    const response = await fetch(`${API_BASE_URL}/resorts/enquiries/admin/${id}`, { method: 'PUT', headers: await authHeaders(), body: JSON.stringify({ status }) });
    if (!response.ok) throw new Error(await response.text() || 'Unable to update resort enquiry.');
    return response.json();
  },
  removeAdmin: async (id: number): Promise<void> => {
    const response = await fetch(`${API_BASE_URL}/resorts/enquiries/admin/${id}`, { method: 'DELETE', headers: await authHeaders() });
    if (!response.ok) throw new Error(await response.text() || 'Unable to delete resort enquiry.');
  }
};

export interface EventEnquiry {
  id: number; referenceId: string; name: string; phone: string; eventCategory: string;
  eventType: string; eventDate: string; eventTime: string; location: string;
  guestCount?: number | null; budget?: number | null; details: string; status: string;
  confirmedAmount?: number | null; advanceAmount?: number | null; createdAt: string; updatedAt: string;
}
export interface CreateEventEnquiry {
  name: string; phone: string; eventCategory: string; eventType: string;
  eventDate: string; eventTime: string; utcOffsetMinutes: number; location: string; guestCount?: number;
  budget?: number; details: string;
}
export const eventEnquiriesAPI = {
  create: async (data: CreateEventEnquiry): Promise<EventEnquiry> => {
    const response = await fetchWithTimeout(`${API_BASE_URL}/events/enquiries`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(data)
    });
    if (!response.ok) throw new Error(await response.text() || 'Unable to submit event enquiry.');
    return response.json();
  },
  getMine: async (): Promise<EventEnquiry[]> => {
    const response = await fetchWithTimeout(`${API_BASE_URL}/events/enquiries/mine`, { headers: await authHeaders() });
    if (!response.ok) throw new Error(response.status === 401 ? 'Please sign in again to view event enquiries.' : 'Unable to load event enquiries.');
    return response.json();
  },
  getAdmin: async (): Promise<EventEnquiry[]> => {
    const response = await fetchWithTimeout(`${API_BASE_URL}/events/enquiries/admin`, { headers: await authHeaders() });
    if (!response.ok) throw new Error(response.status === 403 ? 'Administrator access is required.' : 'Unable to load event enquiries.');
    return response.json();
  },
  updateAdmin: async (id: number, status: string, confirmedAmount?: number): Promise<EventEnquiry> => {
    const response = await fetch(`${API_BASE_URL}/events/enquiries/admin/${id}`, {
      method: 'PUT', headers: await authHeaders(), body: JSON.stringify({ status, confirmedAmount })
    });
    if (!response.ok) throw new Error(await response.text() || 'Unable to update event enquiry.');
    return response.json();
  },
  removeAdmin: async (id: number): Promise<void> => {
    const response = await fetchWithTimeout(`${API_BASE_URL}/events/enquiries/admin/${id}`, { method: 'DELETE', headers: await authHeaders() });
    if (!response.ok) throw new Error(await response.text() || 'Unable to delete event enquiry.');
  }
};


export interface ActivityListing {
  id: number; referenceId: string; hostName: string; name: string; category: string;
  description: string; pickupLocation: string; timingsJson: string; slotsJson: string;
  imagesJson: string; videoUrl: string; pricePerPerson: number; rating: number;
  reviewCount: number; isPublished: boolean; createdAt: string; updatedAt: string;
}
export interface ActivityBooking {
  id: number; referenceId: string; activityListingId: number; firebaseUid: string;
  customerName: string; phone: string; activityDate: string; slot: string;
  participants: number; totalAmount: number; status: string; adminNote: string;
  createdAt: string; updatedAt: string; activity?: ActivityListing;
}
export interface SaveActivityInput {
  hostName: string; name: string; category: string; description: string;
  pickupLocation: string; timingsJson: string; slotsJson: string; imagesJson: string;
  videoUrl: string; pricePerPerson: number; rating: number; reviewCount: number; isPublished: boolean;
}
export const activitiesAPI = {
  browse: async (): Promise<ActivityListing[]> => {
    const response = await fetchWithTimeout(`${API_BASE_URL}/activities`)
    if (!response.ok) throw new Error('Unable to load activities.')
    return response.json()
  },
  getAdmin: async (): Promise<ActivityListing[]> => {
    const response = await fetch(`${API_BASE_URL}/activities/admin`, { headers: await authHeaders() })
    if (!response.ok) throw new Error(response.status === 403 ? 'Administrator access is required.' : 'Unable to load activities.')
    return response.json()
  },
  saveAdmin: async (data: SaveActivityInput, id?: number): Promise<ActivityListing> => {
    const response = await fetch(`${API_BASE_URL}/activities/admin${id ? `/${id}` : ''}`, {
      method: id ? 'PUT' : 'POST', headers: await authHeaders(), body: JSON.stringify(data)
    })
    if (!response.ok) throw new Error(await response.text() || 'Unable to save activity.')
    return response.json()
  },
  removeAdmin: async (id: number): Promise<void> => {
    const response = await fetch(`${API_BASE_URL}/activities/admin/${id}`, { method: 'DELETE', headers: await authHeaders() })
    if (!response.ok) throw new Error(await response.text() || 'Unable to delete activity.')
  },
  book: async (data: { activityListingId: number; customerName: string; phone: string; activityDate: string; utcOffsetMinutes: number; slot: string; participants: number }): Promise<ActivityBooking> => {
    const response = await fetchWithTimeout(`${API_BASE_URL}/activities/bookings`, { method: 'POST', headers: await authHeaders(), body: JSON.stringify(data) })
    if (!response.ok) throw new Error(await response.text() || 'Unable to submit activity booking.')
    return response.json()
  },
  getMine: async (): Promise<ActivityBooking[]> => {
    const response = await fetchWithTimeout(`${API_BASE_URL}/activities/bookings/mine`, { headers: await authHeaders() })
    if (!response.ok) throw new Error(response.status === 401 ? 'Please sign in to view your activity bookings.' : 'Unable to load your activity bookings.')
    return response.json()
  },
  getAdminBookings: async (): Promise<ActivityBooking[]> => {
    const response = await fetch(`${API_BASE_URL}/activities/bookings/admin`, { headers: await authHeaders() })
    if (!response.ok) throw new Error(response.status === 403 ? 'Administrator access is required.' : 'Unable to load activity bookings.')
    return response.json()
  },
  reviewAdminBooking: async (id: number, status: 'Pending' | 'Confirmed' | 'Rejected', adminNote = ''): Promise<ActivityBooking> => {
    const response = await fetch(`${API_BASE_URL}/activities/bookings/admin/${id}`, { method: 'PUT', headers: await authHeaders(), body: JSON.stringify({ status, adminNote }) })
    if (!response.ok) throw new Error(await response.text() || 'Unable to update activity booking.')
    return response.json()
  }
}

export interface MatrimonyPublicProfile {
  id: number; displayName: string; age: number; gender: string; heightCm?: number | null;
  education: string; profession: string; city: string; state: string; nativePlace: string;
  languagesJson: string; about: string; photoUrl: string; preferredAgeMin: number;
  preferredAgeMax: number; preferredCity: string; preferredEducation: string;
}
export interface MatrimonyOwnProfile {
  id: number; displayName: string; gender: string; dateOfBirth: string; heightCm?: number | null;
  education: string; profession: string; city: string; state: string; nativePlace: string;
  languagesJson: string; about: string; photoUrl: string; preferredAgeMin: number;
  preferredAgeMax: number; preferredCity: string; preferredEducation: string;
  verificationStatus: string; status: string; updatedAt: string;
}
export interface MatrimonyInterest {
  id: number; status: string; direction: 'Sent' | 'Received'; profileId: number;
  displayName: string; age: number; city: string; photoUrl: string; contactPhone?: string | null;
}
export interface MatrimonyPlan {
  name: string; amount: number; durationMonths: number; interestLimit: number;
}
export interface MatrimonyPaymentSettings { payeeName: string; upiId: string; qrImageUrl: string }
export interface MatrimonySubscription {
  id: number; plan: string; amount: number; status: string; expiresAt?: string | null;
  adminNote: string; createdAt: string;
}
export interface MatrimonyAdminProfile {
  id: number; firebaseUid: string; displayName: string; age: number; gender: string; city: string;
  state: string; education: string; profession: string; photoUrl: string; verificationStatus: string;
  status: string; phone: string; createdAt: string;
}
export interface MatrimonyAdminSubscription {
  id: number; firebaseUid: string; displayName: string; phone: string; plan: string; amount: number;
  upiTransactionReference: string; paymentScreenshotUrl: string; status: string; adminNote: string;
  expiresAt?: string | null; createdAt: string;
}

async function uploadMatrimonyImage(file: File, route: string, folderLabel: string): Promise<string> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size <= 0 || file.size > 5 * 1024 * 1024)
    throw new Error('Use a JPG, PNG or WebP image up to 5 MB.');
  const ticketResponse = await fetch(`${API_BASE_URL}/storage/${route}`, {
    method: 'POST', headers: await authHeaders(),
    body: JSON.stringify({ fileName: file.name, contentType: file.type, sizeBytes: file.size })
  });
  if (!ticketResponse.ok) throw new Error(await ticketResponse.text() || `Unable to prepare ${folderLabel} upload.`);
  const ticket = await ticketResponse.json() as { uploadUrl: string; publicUrl: string; requiredHeaders: { contentType: string } };
  const uploaded = await fetch(ticket.uploadUrl, { method: 'PUT', headers: { 'Content-Type': ticket.requiredHeaders.contentType }, body: file });
  if (!uploaded.ok) throw new Error(`${folderLabel} upload failed.`);
  return ticket.publicUrl;
}

export const matrimonyAPI = {
  getPlans: async (): Promise<{ plans: MatrimonyPlan[]; payment: MatrimonyPaymentSettings }> => {
    const response = await fetch(`${API_BASE_URL}/matrimony/plans`);
    if (!response.ok) throw new Error('Unable to load membership plans.');
    return response.json();
  },
  getProfiles: async (filters: { city?: string; minAge?: number; maxAge?: number; education?: string; gender?: string } = {}): Promise<MatrimonyPublicProfile[]> => {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => { if (value !== undefined && value !== '') params.set(key, String(value)); });
    const response = await fetch(`${API_BASE_URL}/matrimony/profiles?${params.toString()}`);
    if (!response.ok) throw new Error('Unable to load matrimonial profiles.');
    return response.json();
  },
  getRecommendations: async (): Promise<MatrimonyPublicProfile[]> => {
    const response = await fetch(`${API_BASE_URL}/matrimony/recommendations`, { headers: await authHeaders() });
    if (!response.ok) throw new Error(await response.text() || 'Unable to load recommended matches.');
    return response.json();
  },
  getMine: async (): Promise<MatrimonyOwnProfile> => {
    const response = await fetch(`${API_BASE_URL}/matrimony/profiles/mine`, { headers: await authHeaders() });
    if (response.status === 404) throw new Error('PROFILE_NOT_FOUND');
    if (!response.ok) throw new Error('Unable to load your matrimonial profile.');
    return response.json();
  },
  saveProfile: async (data: Record<string, unknown>) => {
    const response = await fetch(`${API_BASE_URL}/matrimony/profiles/mine`, { method: 'PUT', headers: await authHeaders(), body: JSON.stringify(data) });
    if (!response.ok) throw new Error(await response.text() || 'Unable to save matrimonial profile.');
    return response.json() as Promise<{ id: number; verificationStatus: string; status: string; message: string }>;
  },
  uploadProfilePhoto: (file: File) => uploadMatrimonyImage(file, 'matrimony-profile-photo/upload-url', 'Profile photo'),
  uploadPaymentScreenshot: (file: File) => uploadMatrimonyImage(file, 'matrimony-payment-proof/upload-url', 'Payment screenshot'),
  sendInterest: async (profileId: number) => {
    const response = await fetch(`${API_BASE_URL}/matrimony/interests/${profileId}`, { method: 'POST', headers: await authHeaders() });
    if (!response.ok) throw new Error(await response.text() || 'Unable to send interest.');
    return response.json();
  },
  getInterests: async (): Promise<MatrimonyInterest[]> => {
    const response = await fetch(`${API_BASE_URL}/matrimony/interests/mine`, { headers: await authHeaders() });
    if (!response.ok) throw new Error('Unable to load your interests.');
    return response.json();
  },
  updateInterest: async (id: number, status: 'Accepted' | 'Declined') => {
    const response = await fetch(`${API_BASE_URL}/matrimony/interests/${id}`, { method: 'PUT', headers: await authHeaders(), body: JSON.stringify({ status }) });
    if (!response.ok) throw new Error(await response.text() || 'Unable to update interest.');
    return response.json();
  },
  submitSubscription: async (data: { plan: string; upiTransactionReference: string; paymentScreenshotUrl: string }) => {
    const response = await fetch(`${API_BASE_URL}/matrimony/subscriptions`, { method: 'POST', headers: await authHeaders(), body: JSON.stringify(data) });
    if (!response.ok) throw new Error(await response.text() || 'Unable to submit membership payment.');
    return response.json();
  },
  getSubscriptions: async (): Promise<MatrimonySubscription[]> => {
    const response = await fetch(`${API_BASE_URL}/matrimony/subscriptions/mine`, { headers: await authHeaders() });
    if (!response.ok) throw new Error('Unable to load memberships.');
    return response.json();
  },
  getAdminProfiles: async (): Promise<MatrimonyAdminProfile[]> => {
    const response = await fetch(`${API_BASE_URL}/matrimony/admin/profiles`, { headers: await authHeaders() });
    if (!response.ok) throw new Error(response.status === 403 ? 'Administrator access is required.' : 'Unable to load matrimonial profiles.');
    return response.json();
  },
  moderateAdminProfile: async (id: number, verificationStatus: string, status = 'Active') => {
    const response = await fetch(`${API_BASE_URL}/matrimony/admin/profiles/${id}`, { method: 'PUT', headers: await authHeaders(), body: JSON.stringify({ verificationStatus, status }) });
    if (!response.ok) throw new Error(await response.text() || 'Unable to moderate profile.');
    return response.json();
  },
  getAdminSubscriptions: async (): Promise<MatrimonyAdminSubscription[]> => {
    const response = await fetch(`${API_BASE_URL}/matrimony/admin/subscriptions`, { headers: await authHeaders() });
    if (!response.ok) throw new Error(response.status === 403 ? 'Administrator access is required.' : 'Unable to load matrimonial payments.');
    return response.json();
  },
  reviewAdminSubscription: async (id: number, status: 'Approved' | 'Rejected', adminNote = '') => {
    const response = await fetch(`${API_BASE_URL}/matrimony/admin/subscriptions/${id}`, { method: 'PUT', headers: await authHeaders(), body: JSON.stringify({ status, adminNote }) });
    if (!response.ok) throw new Error(await response.text() || 'Unable to review membership payment.');
    return response.json();
  }
};

export const matrimonyPrivacyAPI = {
  setVisibility: async (visible: boolean) => {
    const response = await fetch(`${API_BASE_URL}/matrimony/profiles/mine/visibility`, { method: 'PUT', headers: await authHeaders(), body: JSON.stringify({ visible }) });
    if (!response.ok) throw new Error(await response.text() || 'Unable to update profile visibility.');
    return response.json() as Promise<{ status: string }>;
  },
  deleteProfile: async () => {
    const response = await fetch(`${API_BASE_URL}/matrimony/profiles/mine`, { method: 'DELETE', headers: await authHeaders() });
    if (!response.ok) throw new Error(await response.text() || 'Unable to delete profile.');
    return response.json() as Promise<{ message: string }>;
  }
};
