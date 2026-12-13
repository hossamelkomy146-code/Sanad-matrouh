import { useMemo } from 'react';
import { User as FirebaseUser } from 'firebase/auth';
import {
  hasSupervisorScope,
  isActiveStaffProfile,
  isCeoProfile,
  isCfoProfile,
  isCustomerServiceProfile,
  isGeneralSupervisorProfile,
  isHonoraryOwnerEmail,
  isInternalHrProfile,
  isOperationalSupervisorProfile,
  isSiteOwnerEmail,
  Supervisor,
} from '../types';

export interface SanadRolePermissions {
  isSiteOwner: boolean;
  isHonoraryOwner: boolean;
  isStaffSuspended: boolean;
  isCeo: boolean;
  isCfo: boolean;
  isInternalHr: boolean;
  isCustomerService: boolean;
  isGeneralSupervisor: boolean;
  canAccessOwnerOps: boolean;
  canAccessFinancials: boolean;
  canAccessInternalHr: boolean;
  isSupervisor: boolean;
  canStoreOps: boolean;
  canUsersHr: boolean;
  canGameya: boolean;
  canClinic: boolean;
  canErrands: boolean;
  canCar: boolean;
  canRoadside: boolean;
  canCraftsman: boolean;
  canOccasions: boolean;
  canMoving: boolean;
  canWater: boolean;
  canCarSales: boolean;
  canLostFound: boolean;
  canApartments: boolean;
  canHomeCare: boolean;
  canCleaning: boolean;
  canLaundry: boolean;
  canMobileAccessories: boolean;
  canAccessCustomerService: boolean;
  isVerifiedCustomer: boolean;
}

export function useSanadRolePermissions(
  firebaseUser: FirebaseUser | null,
  mySupervisorDoc: Supervisor | null
): SanadRolePermissions {
  return useMemo(() => {
    const isSiteOwner =
      !!firebaseUser?.emailVerified && isSiteOwnerEmail(firebaseUser.email);
    const isHonoraryOwner =
      !isSiteOwner &&
      !!firebaseUser?.emailVerified &&
      isHonoraryOwnerEmail(firebaseUser.email);

    const isStaffSuspended = Boolean(mySupervisorDoc) && !isActiveStaffProfile(mySupervisorDoc);
    const isCeo = !isSiteOwner && isCeoProfile(mySupervisorDoc);
    const isCfo = !isSiteOwner && isCfoProfile(mySupervisorDoc);
    const isInternalHr = !isSiteOwner && isInternalHrProfile(mySupervisorDoc);
    const isCustomerService = !isSiteOwner && isCustomerServiceProfile(mySupervisorDoc);
    const isGeneralSupervisor = isSiteOwner || isCeo || isGeneralSupervisorProfile(mySupervisorDoc);

    const canAccessOwnerOps = isSiteOwner || isCeo;
    const canAccessFinancials = isSiteOwner || isCfo;
    const canAccessInternalHr = isSiteOwner || isCeo || isInternalHr;
    const isSupervisor = isSiteOwner || isCeo || isOperationalSupervisorProfile(mySupervisorDoc);

    const canStoreOps = hasSupervisorScope(isSiteOwner, mySupervisorDoc, 'store_ops');
    const canUsersHr = hasSupervisorScope(isSiteOwner, mySupervisorDoc, 'users_hr');
    const canGameya = hasSupervisorScope(isSiteOwner, mySupervisorDoc, 'gameya');
    const canClinic = hasSupervisorScope(isSiteOwner, mySupervisorDoc, 'sanad_clinic');
    const canErrands = hasSupervisorScope(isSiteOwner, mySupervisorDoc, 'sanad_delivery');
    const canCar = hasSupervisorScope(isSiteOwner, mySupervisorDoc, 'sanad_car');
    const canRoadside = hasSupervisorScope(isSiteOwner, mySupervisorDoc, 'sanad_roadside');
    const canCraftsman = hasSupervisorScope(isSiteOwner, mySupervisorDoc, 'sanad_craftsman');
    const canOccasions = hasSupervisorScope(isSiteOwner, mySupervisorDoc, 'sanad_occasions');
    const canMoving = hasSupervisorScope(isSiteOwner, mySupervisorDoc, 'sanad_moving');
    const canWater = hasSupervisorScope(isSiteOwner, mySupervisorDoc, 'sanad_water');
    const canCarSales = hasSupervisorScope(isSiteOwner, mySupervisorDoc, 'sanad_car_sales');
    const canLostFound = hasSupervisorScope(isSiteOwner, mySupervisorDoc, 'sanad_lost_found');
    const canApartments = hasSupervisorScope(isSiteOwner, mySupervisorDoc, 'sanad_apartments');
    const canHomeCare = hasSupervisorScope(isSiteOwner, mySupervisorDoc, 'sanad_home_care');
    const canCleaning = hasSupervisorScope(isSiteOwner, mySupervisorDoc, 'sanad_cleaning');
    const canLaundry = hasSupervisorScope(isSiteOwner, mySupervisorDoc, 'sanad_laundry');
    const canMobileAccessories = hasSupervisorScope(
      isSiteOwner,
      mySupervisorDoc,
      'mobile_accessories'
    );

    const canAccessCustomerService =
      isSiteOwner || isCeo || isGeneralSupervisor || isCustomerService || canUsersHr;

    const isVerifiedCustomer =
      !!firebaseUser && (firebaseUser.emailVerified || !!firebaseUser.phoneNumber);

    return {
      isSiteOwner,
      isHonoraryOwner,
      isStaffSuspended,
      isCeo,
      isCfo,
      isInternalHr,
      isCustomerService,
      isGeneralSupervisor,
      canAccessOwnerOps,
      canAccessFinancials,
      canAccessInternalHr,
      isSupervisor,
      canStoreOps,
      canUsersHr,
      canGameya,
      canClinic,
      canErrands,
      canCar,
      canRoadside,
      canCraftsman,
      canOccasions,
      canMoving,
      canWater,
      canCarSales,
      canLostFound,
      canApartments,
      canHomeCare,
      canCleaning,
      canLaundry,
      canMobileAccessories,
      canAccessCustomerService,
      isVerifiedCustomer,
    };
  }, [firebaseUser, mySupervisorDoc]);
}
