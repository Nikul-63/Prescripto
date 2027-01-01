import validator from 'validator';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { v2 as cloudinary } from 'cloudinary';
import userModel from '../models/userModels.js';
import doctorModel from '../models/doctorModels.js';
import appointmentModel from '../models/appointmentModels.js';
import razorpay from 'razorpay';
import mongoose from 'mongoose';


// create an API to register the user
const registerUser = async (req, res) => {
    try {
        const { name, email, password } = req.body;

        if (!name || !email || !password) {
            return res.status(400).json({
                success: false,
                message: "All fields are required..!"
            });
        }

        const normalizedEmail = email.trim().toLowerCase();

        // validating email
        if (!validator.isEmail(normalizedEmail)) {
            return res.status(400).json({
                success: false,
                message: "Please Enter a valid email address..!"
            })
        }

        // validating strong password
        if (password.length < 8) {
            return res.status(400).json({
                success: false,
                message: 'Password Must at least 8 characters long'
            })
        }

        // check if user already exists or not (this will also save un-neccessary bcrypt work)
        const existingUser = await userModel.findOne({ email: normalizedEmail });

        if (existingUser) {
            return res.status(409).json({
                success: false,
                message: "An account with this email already exists. Please log in instead."
            });
        };

        // hashing user password
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);
        const userData = {
            name: name.trim(),
            email: normalizedEmail,
            password: hashedPassword
        }

        const newUser = new userModel(userData);
        const user = await newUser.save();
        const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET);

        return res.status(201).json({
            success: true,
            token
        });
    } catch (error) {
        console.log(error);

        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "An account with this email already exists. Please log in instead."
            });
        }

        return res.status(500).json({
            success: false,
            message: "Something went wrong while creating your account. Please try again."
        });
    }
}

// creating an API to login to particular user
const login = async (req, res) => {
    try {
        const { email, password } = req.body;
        const user = await userModel.findOne({ email });

        if (!user) {
            return res.json({
                success: false,
                message: "User does not exists..!"
            });
        }

        const isMatch = await bcrypt.compare(password, user.password);

        if (isMatch) {
            const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET);
            res.json({
                success: true,
                token
            })
        } else {
            res.json({
                success: false,
                message: "Invalid Credentials..!"
            })
        }
    } catch (error) {
        console.error(error);
        res.json({
            success: false,
            message: error.message
        });
    }
}

// create an API to get user profile data
const getProfile = async (req, res) => {
    try {
        const { userId } = req.body;
        const userData = await userModel.findById(userId).select('-password');

        res.json({
            success: true,
            userData
        });
    } catch (error) {
        console.log(error);
        res.json({
            success: false,
            message: error.message
        })
    }
}

// create an api to update user profile
const updateProfile = async (req, res) => {
    try {
        const userId = req.userId || req.body.userId;
        const { name, phone, address, dob, gender } = req.body;
        const imageFile = req.file;

        if(!userId)
        {
            return res.status(401).json({
                success: false, 
                message: "Unauthorized: userId missing.",
            });
        }

        if (!name || !phone || !address || !dob || !gender) {
            return res.status(400).json({
                success: false,
                message: "Data Missing..!"
            });
        }

        // safely parsing address
        let parsedAddress;
        try{
            parsedAddress = typeof address === "string" ? JSON.parse(address) : address;
        }catch{
            return res.status(400).json({
                success: false, 
                message: "Invalid address format."
            });
        }

        const updateData = {
            name: name.trim(),
            phone: phone.trim(),
            address: parsedAddress,
            dob,
            gender
        };

        if (imageFile) {
            // upload image to cloudinary
            const imageUpload = await cloudinary.uploader.upload(imageFile.path, { resource_type: 'image' });

            updateData.image = imageUpload.secure_url;
        }

        await userModel.findByIdAndUpdate(userId, updateData);

        return res.status(200).json({
            success: true,
            message: "Profile Updated..!"
        })
    } catch (error) {
        console.error("Error in updateProfile: ", error);
        return res.status(500).json({
            success: false,
            message: error.message
        })
    }
}

// create an api to book appointment
const bookAppointment = async (req, res) => {
    try {
        const { userId, docId, slotDate, slotTime } = req.body;

        if (!userId || !docId || !slotDate?.trim() || !slotTime?.trim()) {
            return res.status(400).json({
                success: false,
                message: "Missing required booking details"
            });
        }

        // 2. Validate mongodb objectId formats before querying
        if (!mongoose.Types.ObjectId.isValid(userId) || !mongoose.Types.ObjectId.isValid(docId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid userId or docId format.",
            });
        }

        const cleanDate = slotDate.trim();
        const cleanTime = slotTime.trim();

        // starting the mongodb session & transactoin
        const session = await mongoose.startSession();

        try {
            session.startTransaction();

            // fetching user inside the transaction session
            const userData = await userModel.findById(userId).select('-password').session(session).lean();

            if (!userData) {
                return res.status(404).json({
                    success: false,
                    message: "User not found."
                });
            }

            const updatedDoctor = await doctorModel.findOneAndUpdate(
                {
                    _id: docId,
                    available: true,
                    [`slots_booked.${cleanDate}`]: { $ne: cleanTime }
                },
                {
                    $addToSet: { [`slots_booked.${cleanDate}`]: cleanTime }
                },
                { new: true, session }
            ).select('-password').lean();

            if (!updatedDoctor) {
                const doctorExists = await doctorModel.exits({ _id: docId }).session(session);

                await session.abortTransaction();

                if (!doctorExists) {
                    return res.status(404).json({
                        success: false,
                        message: "Doctor Not Found.",
                    });
                }

                return res.status(409).json({
                    success: false,
                    message: "Slot not available or doctor is unavailable."
                });
            }

            // doctor data without slots_booked
            const { slots_booked, ...docData } = updatedDoctor;

            const appointmentData = {
                userId,
                docId,
                userData,
                docData,
                amount: docData.fees,
                slotTime: cleanTime,
                slotDate: cleanDate,
                date: Date.now()
            }

            const newAppointment = new appointmentModel(appointmentData);
            await newAppointment.save({ session });

            await session.commitTransaction();

            return res.status(201).json({
                success: true,
                message: "Appointment booked successfully."
            });
        } catch (error) {
            if (session.inTransaction()) {
                await session.abortTransaction();
            }
            console.error("Error in bookAppointment.", error);

            if (error.code === 11000) {
                return res.status(409).json({
                    success: false,
                    message: "This slot is already booked."
                });
            }
            return res.status(500).json({
                success: false,
                message: "Something went wrong while booking the appointment. Please try again."
            });
        } finally {
            await session.endSession();
        }
    } catch (error) {
        console.error("Error in bookAppointment: ", error);
    }
}

// API to get user appointment for frontend my-appointment page
const listAppointment = async (req, res) => {
    try {
        const { userId } = req.body;
        const appointments = await appointmentModel.find({ userId });

        res.json({
            success: true,
            appointments
        });

    } catch (error) {
        console.log(error);
        res.json({
            success: false,
            message: error.message
        })
    }
}

// API to cancel an appointment
const cancleAppointment = async (req, res) => {
    try {
        const { userId, appointmentId } = req.body;

        const appointmentData = await appointmentModel.findById(appointmentId);

        // verify appointment user
        if (!appointmentData || appointmentData.userId !== userId) {
            return res.json({
                success: false,
                message: "Unauthorized Login"
            });
        }

        await appointmentModel.findByIdAndUpdate(appointmentId, { cancelled: true });

        // releasing doctor slot
        const { docId, slotDate, slotTime } = appointmentData;

        const doctorData = await doctorModel.findById(docId);
        let slots_booked = doctorData.slots_booked;

        if (slots_booked && slots_booked[slotDate]) {
            slots_booked[slotDate] = slots_booked[slotDate].filter(e => e !== slotTime);
        }
        await doctorModel.findByIdAndUpdate(docId, { slots_booked });

        res.json({
            success: true,
            message: "Appointment Cancelled..!"
        })
    } catch (error) {
        console.log(error);
        res.status(500).json({
            success: false,
            message: error.message
        })
    }
}

const razorpayInstance = new razorpay({
    key_id: process.env.RAZORPAY_KEY_ID,
    key_secret: process.env.RAZORPAY_SECRET_KEY
});

// crete an api for pay online 
const paymentRazorPay = async (req, res) => {

    try {
        const { appointmentId } = req.body;
        const appointmentData = await appointmentModel.findById(appointmentId);

        if (!appointmentData || appointmentData.cancelled) {
            return res.json({
                success: false,
                message: "Appointment Cancelled or Not Found..!"
            })
        }

        // create option for razorpay payment
        const options = {
            amount: appointmentData.amount * 100,
            currency: process.env.CURRENCY,
            receipt: appointmentId
        }

        // creation of an order
        const order = await razorpayInstance.orders.create(options);

        res.json({
            success: true,
            order
        })
    }
    catch (error) {
        console.log(error);
        res.json({
            success: false,
            message: error.message
        })
    }
}

// API to verify payment of razorpay
const verifyRazorPay = async (req, res) => {
    try {
        const { razorpay_order_id, razorpay_payment_id } = req.body;

        if (!razorpay_order_id) {
            return res.json({
                success: false,
                message: 'Missing Order ID'
            });
        }

        const orderInfo = await razorpayInstance.orders.fetch(razorpay_order_id);

        if (orderInfo.status === 'paid') {
            await appointmentModel.findByIdAndUpdate(orderInfo.receipt, { payment: true });
            res.json({
                success: true,
                message: "Payment Successfull..!"
            })
        }
        else {
            res.json({
                success: false,
                message: "Payment Failed..!"
            })
        }
    }
    catch (error) {
        console.log(error);
        res.json({
            success: false,
            message: error.message
        })
    }
}


export { registerUser, login, getProfile, updateProfile, bookAppointment, listAppointment, cancleAppointment, paymentRazorPay, verifyRazorPay };