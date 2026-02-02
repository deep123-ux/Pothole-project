
const firebaseConfig = {
  apiKey: "AIzaSyDr5mtCbXyPlwiJPNvd5e0_pZ9xCmoGnGk",
  authDomain: "pothole-watch-india-fb593.firebaseapp.com",
  projectId: "pothole-watch-india-fb593",
  storageBucket: "pothole-watch-india-fb593.firebasestorage.app",
  messagingSenderId: "317310889138",
  appId: "1:317310889138:web:ecd4050ff2a5b2fa7d6dab"
};

// Initialize Firebase
firebase.initializeApp(firebaseConfig);

// Get Firebase service references
const auth = firebase.auth();
const db = firebase.firestore();
// NO STORAGE REFERENCE

// Test Firestore connection
db.enableNetwork().then(() => {
    console.log('Connected to Firestore!');
}).catch((error) => {
    console.log('Firestore connection failed:', error);
});

// Firebase Helper Functions - Firestore Only
const FirebaseHelper = {
    // User Management
    async registerUser(email, password, username) {
        try {
            console.log('Starting registration for:', email);
            
            const userCredential = await auth.createUserWithEmailAndPassword(email, password);
            const user = userCredential.user;
            
            console.log('User created successfully:', user.uid);

            // Wait for Firebase to set up the user session
            await new Promise(resolve => setTimeout(resolve, 1000));

            try {
                await db.collection('users').doc(user.uid).set({
                    username: username,
                    email: email,
                    createdAt: firebase.firestore.FieldValue.serverTimestamp(),
                    userId: user.uid
                });
                console.log('User data saved to Firestore');
            } catch (firestoreError) {
                console.warn('Firestore save warning:', firestoreError.message);
            }

            return { success: true, user };
        } catch (error) {
            console.error('Registration error:', error);
            return { success: false, error: error.message };
        }
    },

    async loginUser(email, password) {
        try {
            const userCredential = await auth.signInWithEmailAndPassword(email, password);
            const user = userCredential.user;
            return { success: true, user };
        } catch (error) {
            console.error('Login error:', error);
            return { success: false, error: error.message };
        }
    },

    // Compress and convert image to base64
    async compressImageToBase64(file, maxWidth = 800, quality = 0.7) {
        return new Promise((resolve, reject) => {
            const canvas = document.createElement('canvas');
            const ctx = canvas.getContext('2d');
            const img = new Image();
            
            img.onload = () => {
                try {
                    // Calculate new dimensions
                    const ratio = Math.min(maxWidth / img.width, maxWidth / img.height);
                    canvas.width = img.width * ratio;
                    canvas.height = img.height * ratio;
                    
                    // Draw and compress
                    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                    
                    // Convert to base64
                    const base64 = canvas.toDataURL('image/jpeg', quality);
                    
                    // Check size (Firestore has 1MB document limit)
                    if (base64.length > 800000) { // ~800KB to be safe
                        // Compress more aggressively
                        const smallerBase64 = canvas.toDataURL('image/jpeg', 0.5);
                        resolve(smallerBase64);
                    } else {
                        resolve(base64);
                    }
                } catch (error) {
                    reject(error);
                }
            };
            
            img.onerror = () => reject(new Error('Failed to load image'));
            img.src = URL.createObjectURL(file);
        });
    },

    // Submit pothole report with embedded image
    async submitPotholeReport(reportData, imageFile) {
        try {
            const user = auth.currentUser;
            if (!user) throw new Error('User not authenticated');

            console.log('Starting report submission...');

            // Convert image to base64
            console.log('Processing image...');
            const imageBase64 = await this.compressImageToBase64(imageFile);
            console.log('Image processed, size:', Math.round(imageBase64.length / 1024), 'KB');

            // Prepare report data with embedded image
            const report = {
                ...reportData,
                imageData: imageBase64, // Store image as base64 in Firestore
                imageInfo: {
                    originalName: imageFile.name,
                    originalSize: imageFile.size,
                    type: imageFile.type,
                    processedSize: imageBase64.length
                },
                userId: user.uid,
                userEmail: user.email,
                status: 'pending',
                createdAt: firebase.firestore.FieldValue.serverTimestamp(),
                submittedAt: new Date().toISOString()
            };

            console.log('Saving report to Firestore...');
            
            // Save to Firestore
            const docRef = await db.collection('reports').add(report);

            console.log('Report saved successfully:', docRef.id);
            return { success: true, reportId: docRef.id };
        } catch (error) {
            console.error('Report submission error:', error);
            
            // Provide specific error messages
            let errorMessage = error.message;
            if (error.message.includes('document too large')) {
                errorMessage = 'Image file is too large. Please try a smaller image.';
            } else if (error.message.includes('Failed to load image')) {
                errorMessage = 'Invalid image file. Please try a different image.';
            }
            
            return { success: false, error: errorMessage };
        }
    },

    // Password Reset
    async resetPassword(email) {
        try {
            await auth.sendPasswordResetEmail(email);
            return { success: true };
        } catch (error) {
            console.error('Password reset error:', error);
            return { success: false, error: error.message };
        }
    },

    // User State
    onAuthStateChanged(callback) {
        return auth.onAuthStateChanged(callback);
    },

    getCurrentUser() {
        return auth.currentUser;
    },

    async logout() {
        try {
            await auth.signOut();
            return { success: true };
        } catch (error) {
            console.error('Logout error:', error);
            return { success: false, error: error.message };
        }
    },

    // Get user reports
    async getUserReports(userId) {
        try {
            const snapshot = await db.collection('reports')
                .where('userId', '==', userId)
                .orderBy('createdAt', 'desc')
                .get();
            
            const reports = [];
            snapshot.forEach(doc => {
                reports.push({ id: doc.id, ...doc.data() });
            });
            
            return { success: true, reports };
        } catch (error) {
            console.error('Error fetching reports:', error);
            return { success: false, error: error.message };
        }
    }
};