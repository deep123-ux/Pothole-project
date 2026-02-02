// const db = firebase.database();
// const storage = firebase.storage();

// document.getElementById("reportForm").addEventListener("submit", async (e) => {
//   e.preventDefault();

//   const user = localStorage.getItem("username");
//   const location = document.getElementById("location").value;
//   const description = document.querySelector("textarea[name='description']").value;
//   const date = document.querySelector("input[name='date']").value;
//   const severity = document.querySelector("select[name='severity']").value;
//   const mediaFile = document.getElementById("media").files[0];

//   if (!mediaFile) {
//     alert("Please upload an image or video.");
//     return;
//   }

//   const reportId = Date.now();
//   const mediaRef = storage.ref(`reports/${reportId}/${mediaFile.name}`);

//   try {
//     // Upload to Firebase Storage
//     await mediaRef.put(mediaFile);
//     const mediaURL = await mediaRef.getDownloadURL();

//     // Save to Realtime Database
//     await db.ref("reports/" + reportId).set({
//       username: user,
//       location,
//       description,
//       date,
//       severity,
//       mediaURL,
//       submittedAt: new Date().toISOString()
//     });

//     // ✅ Redirect to thankyou.html with query param
//     window.location.href = `thankyou.html?reportId=${reportId}`;
//   } catch (error) {
//     console.error("Error submitting report:", error);
//     alert("Submission failed. Please try again.");
//   }
// });


let isSubmitting = false;

document.getElementById("reportForm").addEventListener("submit", async (e) => {
    e.preventDefault();

    if (isSubmitting) {
        console.log('Submission already in progress...');
        return;
    }

    try {
        isSubmitting = true;

        // Check authentication
        const user = firebase.auth().currentUser;
        if (!user) {
            alert("Please log in first!");
            window.location.href = "login.html";
            return;
        }

        // Get form data
        const location = document.getElementById("location").value;
        const description = document.querySelector("textarea[name='description']").value;
        const date = document.querySelector("input[name='date']").value;
        const severity = document.querySelector("select[name='severity']").value;
        const mediaFile = document.getElementById("media").files[0];

        // Validation
        if (!location.trim()) {
            alert("Please allow location access or enter location manually.");
            return;
        }

        if (!description.trim() || description.trim().length < 10) {
            alert("Please provide a detailed description (at least 10 characters).");
            return;
        }

        if (!date) {
            alert("Please select the date when you spotted the pothole.");
            return;
        }

        if (!severity) {
            alert("Please select the severity level.");
            return;
        }

        if (!mediaFile) {
            alert("Please upload an image.");
            return;
        }

        // File size check (max 5MB for base64 conversion)
        if (mediaFile.size > 5 * 1024 * 1024) {
            alert("Image file is too large. Please choose an image smaller than 5MB.");
            return;
        }

        // Only allow images for Firestore storage
        if (!mediaFile.type.startsWith('image/')) {
            alert("Please upload only image files (JPG, PNG, WebP, etc.).");
            return;
        }

        // Show loading state
        const submitButton = document.querySelector("button[type='submit']");
        submitButton.disabled = true;
        submitButton.textContent = "Processing image...";

        // Create progress indicator
        const progressDiv = document.createElement('div');
        progressDiv.id = 'upload-progress';
        progressDiv.innerHTML = `
            <div style="background: #e3f2fd; padding: 15px; border-radius: 8px; margin: 15px 0;">
                <p style="color: #1976d2; margin: 0; font-weight: bold;">📤 Submitting Your Report...</p>
                <div style="background: #fff; height: 20px; border-radius: 10px; margin: 10px 0; overflow: hidden;">
                    <div id="progress-bar" style="background: #4caf50; height: 100%; width: 20%; transition: width 0.3s;"></div>
                </div>
                <p id="progress-text" style="color: #666; margin: 5px 0 0 0; font-size: 0.9em;">Processing image...</p>
            </div>
        `;
        submitButton.parentNode.insertBefore(progressDiv, submitButton);

        // Update progress
        function updateProgress(percent, text) {
            const progressBar = document.getElementById('progress-bar');
            const progressText = document.getElementById('progress-text');
            if (progressBar) progressBar.style.width = percent + '%';
            if (progressText) progressText.textContent = text;
        }

        updateProgress(40, 'Compressing image...');

        // Prepare report data
        const reportData = {
            location: location.trim(),
            description: description.trim(),
            date,
            severity,
            submittedAt: new Date().toISOString(),
            deviceInfo: {
                userAgent: navigator.userAgent,
                timestamp: new Date().getTime()
            }
        };

        updateProgress(70, 'Saving to database...');
        submitButton.textContent = "Saving report...";

        console.log('Submitting report data:', reportData);

        // Submit report
        const result = await FirebaseHelper.submitPotholeReport(reportData, mediaFile);

        if (result.success) {
            updateProgress(100, 'Report submitted successfully! ✅');
            console.log('Report submitted successfully with ID:', result.reportId);
            
            submitButton.textContent = "Success! Redirecting...";
            
            setTimeout(() => {
                window.location.href = `thankyou.html?reportId=${result.reportId}`;
            }, 1000);
        } else {
            throw new Error(result.error || "Submission failed");
        }

    } catch (error) {
        console.error("Error submitting report:", error);
        
        let errorMessage = "Submission failed: ";
        
        if (error.message.includes('too large')) {
            errorMessage += "Image is too large. Please try a smaller image.";
        } else if (error.message.includes('Invalid image')) {
            errorMessage += "Invalid image file. Please try a different image.";
        } else if (error.message.includes('network')) {
            errorMessage += "Network error. Please check your connection.";
        } else {
            errorMessage += error.message;
        }
        
        alert(errorMessage);
        
        // Reset form state
        const submitButton = document.querySelector("button[type='submit']");
        if (submitButton) {
            submitButton.disabled = false;
            submitButton.textContent = "Submit Report";
        }
        
        // Remove progress indicator
        const progressDiv = document.getElementById('upload-progress');
        if (progressDiv) {
            progressDiv.remove();
        }
    } finally {
        isSubmitting = false;
    }
});