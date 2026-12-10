export type UserRole = "candidate" | "employer" | "admin";

export type Profile = {
  id: string;
  role: UserRole;
  full_name: string;
  email: string;
  created_at: string;
};
