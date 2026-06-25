import { 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  signOut, 
  sendPasswordResetEmail,
  onAuthStateChanged,
  sendEmailVerification,
  updatePassword,
  deleteUser,
  updateProfile,
  signInWithCredential,
  GoogleAuthProvider,
  User as FirebaseUser
} from 'firebase/auth';
import { firebaseAuth } from './firebase';

export const authService = {
  loginWithEmail: (email: string, pass: string) => {
    return signInWithEmailAndPassword(firebaseAuth, email, pass);
  },

  registerWithEmail: (email: string, pass: string) => {
    return createUserWithEmailAndPassword(firebaseAuth, email, pass);
  },

  sendPasswordReset: (email: string) => {
    return sendPasswordResetEmail(firebaseAuth, email);
  },

  signOutUser: () => {
    return signOut(firebaseAuth);
  },

  onAuthStateChanged: (callback: (user: FirebaseUser | null) => void) => {
    return onAuthStateChanged(firebaseAuth, callback);
  },
  
  getCurrentUser: () => {
    return firebaseAuth.currentUser;
  },

  verifyEmail: async () => {
    const user = firebaseAuth.currentUser;
    if (user) {
      return sendEmailVerification(user);
    }
    throw new Error("No active authenticated user found to verify.");
  },

  changePassword: async (newPass: string) => {
    const user = firebaseAuth.currentUser;
    if (user) {
      return updatePassword(user, newPass);
    }
    throw new Error("No active authenticated user found to change password.");
  },

  deleteAccount: async () => {
    const user = firebaseAuth.currentUser;
    if (user) {
      return deleteUser(user);
    }
    throw new Error("No active authenticated user found to delete.");
  },

  updateAuthProfile: async (name: string, photoURL?: string) => {
    const user = firebaseAuth.currentUser;
    if (user) {
      return updateProfile(user, { displayName: name, photoURL });
    }
    throw new Error("No active authenticated user found to update profile.");
  },

  loginWithGoogleCredential: async (idToken: string) => {
    const credential = GoogleAuthProvider.credential(idToken);
    return signInWithCredential(firebaseAuth, credential);
  }
};
