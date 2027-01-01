import React from 'react';
import { useState } from 'react';
import { createContext } from 'react';
import { toast } from 'react-toastify';
import axios from 'axios';

export const DoctorContext = createContext();

const DoctorContextProvider = (props) => {
    const backendUrl = import.meta.env.VITE_BACKEND_URL;
    const [dToken, setDToken] = useState(localStorage.getItem('dToken')?localStorage.getItem('dToken'):'');

    const [appointments, setAppointments] = useState([]);
    const [dashData, setDashData] = useState(null);
    const [profileData, setProfileData ] = useState(null);

    const getAuthHeaders = () => ({ headers: { dtoken: dToken}});

    const getAppointments = async () => {
        try
        {
            const { data } = await axios.get(backendUrl + '/api/doctor/appointments', getAuthHeaders());

            if(data.success)
            {
                setAppointments(data.appointments);
            }
            else 
            {
                toast.error(data.message);
            }
        }catch(error)
        {
            console.error(error);
            toast.error(error.response?.data?.message || error.message);
        }
    }

    const completeAppointment = async (appointmentId) => {
        try
        {
            const { data } = await axios.post(`${backendUrl}/api/doctor/complete-appointment`, { appointmentId }, getAuthHeaders());

            if(data.success)
            {
                toast.success(data.message);
                getAppointments();
                getDashData();
            }
            else 
            {
                toast.error(data.message);
            }
        }catch(error)
        {
            console.error(error);
            toast.error(error.response?.data?.message || error.message);
        }
    }

    const cancleAppointment = async (appointmentId) => {
        try
        {
            const { data } = await axios.post(`${backendUrl}/api/doctor/cancle-appointment`, {appointmentId}, getAuthHeaders());

            if(data.success)
            {
                toast.success(data.message);
                getAppointments();
                getDashData();
            }
            else 
            {
                toast.error(data.message);
            }
        }catch(error)
        {
            console.error(error);
            toast.error(error.response?.data?.message || error.message);
        }
    }

    const getDashData = async () => {
        try
        {
            const { data } = await axios.get(`${backendUrl}/api/doctor/dashboard`, getAuthHeaders());

            if(data.success)
            {
                setDashData(data.dashData);
            }
            else 
            {
                toast.error(data.message);
            }
        }catch(error)
        {
            console.log(error);
            toast.error(error.response?.data?.message || error.message);
        }
    }

    const getProfileData = async () => {
        try{
            const { data } = await axios.get(`${backendUrl}/api/doctor/profile`, getAuthHeaders());

            if(data.success)
            {
                setProfileData(data.profileData);
                console.log(data.profileData);
            }
            else
            {
                toast.error(data.message);
            }
        }catch(error)
        {
            console.log(error);
            toast.error(error.message);
        }
    }

    const value = {
        dToken, setDToken, 
        backendUrl, 
        appointments, setAppointments, 
        getAppointments, 
        completeAppointment,
        cancleAppointment, 
        getDashData, 
        dashData, setDashData,
        profileData, setProfileData,
        getProfileData
    }

    return (
        <DoctorContext.Provider value={value}>
            {props.children}
        </DoctorContext.Provider>
    )
}

export default DoctorContextProvider;