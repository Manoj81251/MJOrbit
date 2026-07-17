# MJOrbit Technical Documentation

## Architecture Overview

MJOrbit is built with:

- **Frontend**: React with React Router
- **Backend**: Node.js with Express
- **Database**: PostgreSQL with Supabase
- **Authentication**: JWT tokens
- **File Storage**: Local filesystem (uploads directory)

## Recent Updates (v2.0)

### 1. Enhanced User Profile System

#### Components

- **UserProfile.jsx** - Main profile page with view/edit modes
  - Location: `frontend/src/pages/mjorbit/UserProfile.jsx`
  - Features:
    - Profile completion percentage
    - Field-by-field editing
    - Resume upload
    - Form validation
    - Loading states with overlays
    - Toast notifications

#### API Endpoints Used

- `GET /auth/me` - Get current user session
- `PUT /auth/profile` - Update profile (form-data with optional file)

#### Form Fields

```javascript
{
  name: String (required),
  email: String (required),
  phone: String (required),
  bio: String,
  current_role: String,
  experience: String,
  skills: String (required, comma-separated),
  preferred_location: String,
  preferred_job_type: String,
  linkedin_url: String (URL),
  naukri_url: String (URL),
  resume: File (PDF/DOC/DOCX - optional)
}
```

### 2. Job Matching Service

#### File Location

- `frontend/src/services/jobMatchingService.js`

#### Functions

**calculateJobMatch(profile, job)**

- Analyzes skill overlap between profile and job
- Returns match percentage (0-100)
- Lists matched and missing skills

**generateLinkedInUpdateText(profile, job)**

- Creates LinkedIn headline suggestion
- Generates LinkedIn About section text
- Lists recommended skills to add

**generateNaukriUpdateText(profile, job)**

- Creates Naukri headline
- Generates professional summary
- Provides keyword tags

**generateResumeUpdateSuggestions(profile, job)**

- Suggests which skills to highlight
- Identifies skills to add
- Provides role-specific recommendations

**getJobMatchColor(matchScore)**

- Returns hex color for score visualization
- Green (80%+), Amber (60-79%), Red (40-59%), Gray (<40%)

**getJobMatchLabel(matchScore)**

- Returns human-readable match description

#### Usage Example

```javascript
import {
  calculateJobMatch,
  generateLinkedInUpdateText,
} from "../../services/jobMatchingService";

const match = calculateJobMatch(userProfile, selectedJob);
console.log(`Match Score: ${match.matchScore}%`);

const linkedInSuggestions = generateLinkedInUpdateText(
  userProfile,
  selectedJob,
);
console.log(`Headline: ${linkedInSuggestions.headline}`);
```

### 3. OrbitDashboard Enhancements

#### Changes

- Added Profile tab showing user summary
- Profile completion percentage at top
- Job/project selection for intelligence panel
- Improved layout with responsive grid
- Edit Profile button

#### Tabs

1. **Overview** - Stats cards with counts
2. **Company Portals** - Company job listings
3. **Freelance Jobs** - Freelance project listings
4. **Career Optimizer** - Optimizer interface
5. **Applications** - Application history
6. **Profile** - User profile summary

#### Components Used

- ProfileIntelligencePanel (for job suggestions)
- CompactPageHeader (for title section)
- LoadingProvider (for loading overlays)

### 4. ProfileIntelligencePanel

#### Location

`frontend/src/components/ProfileIntelligencePanel.jsx`

#### Props

```javascript
{
  profile: Object,           // User profile data
  selectedJob: Object,       // Selected job/project
  onRunOptimizer: Function   // Callback for optimizer button
}
```

#### Features

- 4 tabs: LinkedIn, Naukri, Resume Match, Suggestions
- Copy buttons for each suggestion
- Real-time updates when job selected
- Skill matching analysis
- Match score and label

#### Displayed on

- CompanyJobsPage
- FreelanceProjectsPage
- OrbitDashboard

### 5. Database Schema

#### Existing admins Table Fields

```sql
- id: SERIAL PRIMARY KEY
- name: VARCHAR(255)
- email: VARCHAR(255)
- phone: VARCHAR(30) UNIQUE
- password_hash: TEXT
- role: VARCHAR(20) ('super_admin', 'admin', 'user')
- status: VARCHAR(20) ('active', 'inactive')
- bio: TEXT
- photo_url: TEXT
- current_role: TEXT
- experience: TEXT
- skills: TEXT (comma-separated)
- preferred_location: TEXT
- preferred_job_type: TEXT
- linkedin_url: TEXT
- naukri_url: TEXT
- resume_url: TEXT
- created_at: TIMESTAMP
- updated_at: TIMESTAMP
```

**Note**: No migrations required - all fields already exist!

### 6. API Integration

#### Profile-Related Endpoints

**Login**

```
POST /auth/admin-login
Body: { phone/email, password }
Response: { token, user, admin }
```

**Register**

```
POST /auth/register
Body: FormData with all profile fields + resume file
Response: { success, admin }
```

**Get Session**

```
GET /auth/me
Headers: Authorization: Bearer {token}
Response: { admin, user }
```

**Update Profile**

```
PUT /auth/profile
Headers: Authorization: Bearer {token}
Body: FormData with profile updates + optional resume file
Response: { admin, user }
```

### 7. Routing

#### New Routes

```javascript
// User Profile page - accessible to all authenticated users
GET /profile
  - Component: UserProfile
  - Access: admin, super_admin, user
  - Protected: Yes

// Other routes remain unchanged
```

#### Navigation Updates

- Sidebar link changed: `/admin/profile` → `/profile`
- All user roles can access `/profile`

### 8. Styling

#### New CSS Classes

```css
/* Profile Card */
.profile-card
.profile-card-header
.profile-card-title
.profile-completion
.completion-bar
.completion-fill

/* Profile View */
.profile-view
.profile-section
.profile-item
.profile-item a

/* Profile Form */
.profile-form
.form-section
.form-actions

/* Orbit Profile */
.orbit-profile-section
.orbit-profile-header
.orbit-profile-info
.orbit-profile-avatar
.orbit-profile-grid
.profile-detail-card
.profile-detail-label
.profile-detail-value

/* Job Cards */
.orbit-job-list
.orbit-job-card
.orbit-job-card:hover
.orbit-job-card.active
.job-role-chip

/* Responsive */
@media (max-width: 768px) { ... }
@media (max-width: 480px) { ... }
```

### 9. Loading & Error Handling

#### LoadingProvider

```javascript
const {
  runWithLoading,
  navigateWithLoading,
  startManualLoading,
  stopManualLoading,
} = useLoading();

// Run async task with overlay
await runWithLoading(
  () => updateAuthenticatedProfile(formData),
  "Saving profile...",
);

// Navigate with loading state
navigateWithLoading("/dashboard", { message: "Loading..." });
```

#### ToastProvider

```javascript
const { showSuccessToast, showErrorToast, showWarningToast } = useToast();

showSuccessToast("Profile updated successfully");
showErrorToast("Failed to update profile");
showWarningToast("Please complete required fields");
```

### 10. File Upload

#### Resume Upload

- Location: `/uploads/` directory on backend
- Formats: PDF, DOC, DOCX
- Size: Typically < 10MB
- Stored as: FormData file field

#### Implementation

```javascript
const formData = new FormData();
formData.append("name", form.name);
// ... other fields
if (form.resume) {
  formData.append("resume", form.resume);
}

const response = await updateAuthenticatedProfile(formData);
```

### 11. Error Handling

#### Profile Update Errors

- Email/phone already in use → 409 Conflict
- Invalid data → 400 Bad Request
- Not authenticated → 401 Unauthorized
- Server error → 500 Internal Server Error

#### User Feedback

- Global toast notifications
- Inline field validation
- Loading overlays block interactions
- Error messages shown in UI

### 12. Performance Considerations

#### Optimization

- Profile data cached in component state
- Job matching calculated on-demand
- LazyLoading for routes
- Responsive grid layouts

#### Best Practices

- Only load profile data on page mount
- Update only changed fields
- Use FormData for file uploads
- Cancel pending requests on unmount

## Testing Checklist

### Functional Tests

- [ ] New user registration with all fields
- [ ] Login with registered credentials
- [ ] Profile page loads with user data
- [ ] Edit profile form saves changes
- [ ] Resume upload and display
- [ ] Profile completion percentage accurate
- [ ] Dashboard shows profile tab
- [ ] Job selection updates intelligence panel
- [ ] LinkedIn/Naukri suggestions generate correctly
- [ ] Copy buttons work for suggestions

### Integration Tests

- [ ] API calls use correct endpoints
- [ ] Authentication token included in requests
- [ ] FormData properly formatted for file uploads
- [ ] Error responses handled gracefully
- [ ] Loading overlays appear/disappear correctly
- [ ] Toast notifications display

### UI/UX Tests

- [ ] Mobile responsive (480px, 768px, 1024px)
- [ ] Form validation shows errors
- [ ] Required fields marked clearly
- [ ] Edit/view toggle works smoothly
- [ ] Tab switching works
- [ ] No layout shifts or flashing

### Browser Compatibility

- [ ] Chrome/Chromium
- [ ] Firefox
- [ ] Safari
- [ ] Edge
- [ ] Mobile browsers

## Security Considerations

### Authentication

- JWT tokens with expiration
- Secure password hashing (bcrypt)
- Protected routes with ProtectedRoute component
- Session validation on page load

### Data Protection

- HTTPS in production
- Environment variables for secrets
- SQL injection prevention via parameterized queries
- XSS protection via React escaping

### File Handling

- Only PDF/DOC/DOCX allowed
- File size validation
- Malware scanning recommended
- Secure storage with access control

## Development Setup

### Prerequisites

```bash
node --version  # v14+
npm --version   # v6+
```

### Dependencies

```json
{
  "react": "^18.0.0",
  "react-router-dom": "^6.0.0",
  "axios": "^1.4.0",
  "lucide-react": "^0.x.0"
}
```

### Running Locally

```bash
cd backend/frontend
npm install
npm start
```

### Backend Setup

```bash
cd backend
npm install
node SRC/app.js
```

## Deployment Notes

### Build

```bash
npm run build
```

### Environment Variables

```
REACT_APP_API_URL=https://api.example.com
DATABASE_URL=postgresql://...
JWT_SECRET=...
```

### Database Migration

No migrations needed - all fields already exist!

## Future Enhancements

### Planned Features

1. Profile image upload and cropping
2. AI-powered resume optimization
3. Real-time skill recommendations
4. Multi-language support
5. Advanced job matching with ML
6. Profile visibility/privacy settings
7. Skill endorsements
8. Experience timeline
9. Certifications display
10. Portfolio links

### Technical Debt

1. Add TypeScript for type safety
2. Implement React Query for data caching
3. Add comprehensive error boundaries
4. Improve accessibility (a11y)
5. Add unit/integration tests
6. Optimize bundle size
7. Add analytics tracking

## Support & Maintenance

### Monitoring

- Track login/registration success rates
- Monitor profile update errors
- Check file upload failures
- Review load times

### Troubleshooting

See USER_GUIDE.md for user-facing troubleshooting

### Logging

- API errors logged with timestamps
- Authentication failures tracked
- Profile updates logged for audit trail

---

**Last Updated**: December 2024
**Version**: 2.0
**Maintainers**: Development Team
