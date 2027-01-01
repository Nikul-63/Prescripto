# Prescripto — Doctor Appointment Booking System

A full-stack MERN (MongoDB, Express.js, React, Node.js) web application for booking doctor appointments, managing schedules, and handling patient/doctor profiles with an Admin & Doctor dashboard.

## Live Demo
- **Patient Frontend:** *(https://prescripto-1-frontend-nig9.onrender.com)*
- **Admin / Doctor Panel:** *(https://prescripto-1-admin-7mqz.onrender.com/)*
- **Backend API:** *(https://prescripto-j3ul.onrender.com)*

## Key Features

### Patient Portal (`client/`)
- Browse doctors by speciality and view detailed doctor profiles.
- Book appointments for available date and time slots.
- View and manage booked appointments.
- Update personal profile details (name, phone, address, gender, DOB, and profile photo via Cloudinary).
- Secure JWT-based authentication.

### Doctor Panel (`admin/`)
- Dedicated doctor login and logout flow.
- **Dashboard:** View total earnings, appointment count, patient count, and latest bookings.
- **Appointments:** Mark appointments as completed or cancelled.
- **Profile Management:** View and edit bio/about, consultation fees, address, and availability status.

### Admin Panel (`admin/`)
- View and manage all doctors and appointments across the platform.
- Add new doctors and toggle doctor availability.
- Cancel active appointments or permanently delete cancelled appointments to keep the dashboard clean.

## Technical Highlights
- **Race-Condition-Safe Booking with MongoDB Transactions:** The `bookAppointment` endpoint uses MongoDB multi-document session transactions (`startSession`, `startTransaction`, `commitTransaction`) combined with atomic `findOneAndUpdate` (`$ne` / `$addToSet`) to prevent double bookings and **ghost bookings** (a slot locked in `doctors` with no matching document in `appointments`).
- **Input & Data Integrity:** Includes `ObjectId` validation (`mongoose.Types.ObjectId.isValid`), trimmed inputs, safe `JSON.parse` handling, and explicit `400` / `401` / `404` / `409` HTTP status codes.
- **Image Uploads:** Profile images are handled with Multer and stored on Cloudinary.

## Tech Stack
- **Frontend (`client/` & `admin/`):** React, Vite, Tailwind CSS, Axios, React Router, React Toastify
- **Backend (`server/`):** Node.js, Express.js, MongoDB, Mongoose, JWT, Bcrypt, Multer, Cloudinary

## Project Structure
```text
Prescripto/
├── client/          # Patient-facing React app
├── admin/           # Admin & Doctor dashboard React app
└── server/          # Express API & MongoDB models/controllers
    ├── controllers/
    ├── models/
    └── routes/
