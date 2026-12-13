import { createSlice,PayloadAction } from "@reduxjs/toolkit";

import type User from "@/interface/user"




interface UserState{
    data:User|null
    status:"idle" |"loading"|"succeeded"|"failed"
    error:string|null;
}


const initialState: UserState = { data: null, status: "idle", error: null };

const userSlice = createSlice({
  name: "user",
  initialState,
  reducers: {
    setUserLoading(state) { state.status = "loading"; state.error = null; },
    setUser(state, action: PayloadAction<User>) {
      state.data = action.payload; state.status = "succeeded"; state.error = null;
    },
    setUserError(state, action: PayloadAction<string>) {
      state.status = "failed"; state.error = action.payload;
    },
    clearUser(state) { state.data = null; state.status = "idle"; state.error = null; },
  },
});

export const { setUser, setUserLoading, setUserError, clearUser } = userSlice.actions;
export default userSlice.reducer;