import api from "../axios_api";
import { ApiResponse } from "../response";

interface LoginData {
  access_token: string;
  refresh_token: string;
  /** "clothing_admin", or "superadmin" when a super admin signs in here. */
  role: "clothing_admin" | "superadmin";
  user: { id: number; username: string; email: string };
}

export const login = async (
  username: string,
  password: string
): Promise<ApiResponse<LoginData | null>> => {
  try {
    const response = await api.post("/admin/clothing-auth/login/", { username, password });
    if (response.data?.success) {
      return {
        success: true,
        status: response.status,
        message: response.data.message,
        data: response.data.data,
      };
    }
    return {
      success: false,
      status: response.status,
      message: response.data?.message ?? "Login failed",
      data: null,
    };
  } catch (error: unknown) {
    const err = error as { response?: { data?: { message?: string }; status?: number } };
    return {
      success: false,
      status: err.response?.status ?? 400,
      message: err.response?.data?.message ?? "Invalid username or password",
      data: null,
    };
  }
};
