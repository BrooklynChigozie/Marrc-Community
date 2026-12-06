export interface Document {
  id: string;
  title: string;
  matter_reference: string;
}

export interface Donation {
  id: string;
  donor_name: string;
  amount: number;
  method: string;
  campaign: string;
}

export interface Contact {
  id: string;
  name: string;
  role: string;
  organisation: string;
}

export interface Matter {
  id: string;
  reference: string;
  title: string;
  status: string;
  opened_at: string;
}

export interface Donor {
  id: string;
  name: string;
  email: string;
  phone: string;
  anonymised: boolean;
}

export interface Interaction {
  id: string;
  contact_id: string;
  type: string;
  notes: string;
  occurred_at: string;
  logged_by: string;
}

export interface Task {
  id: string;
  title: string;
  matter_id: string | null;
  contact_id: string | null;
  assigned_to: string;
  due_date: string;
  status: string;
}

export interface User {
  id: string;
  email: string;
  display_name: string;
  role_id: string;
}

export interface Role {
  id: string;
  name: string;
}
