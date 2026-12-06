import * as XLSX from 'xlsx';
import adminService from './adminService';

/**
 * Service to manage participant data.
 * Fetches real registration data exclusively from the backend API.
 * No mock/sample/fallback data is used.
 */
export const participantService = {
  /**
   * Fetch participants with optional search and event filtering.
   * @param {Object} options - { search: string, eventName: string }
   * @returns {Promise<Array>} List of participant records from the database
   */
  getParticipants: async ({ search = '', eventName = 'ALL' } = {}) => {
    const realData = await adminService.getRegistrations({
      search: search.trim(),
      eventName: eventName !== 'ALL' ? eventName : '',
    });

    if (!Array.isArray(realData)) {
      return [];
    }

    return realData.map((reg) => ({
      id: reg.id,
      studentName: reg.studentName,
      collegeName: reg.college,
      department: reg.department,
      rollNumber: reg.rollNumber,
      // lotName: dynamically assigned lot name from DB
      lotName: reg.lotName || '-',
      // attendanceStatus: not stored in the entity yet; show '-' until the field is added
      attendanceStatus: reg.attendanceStatus || '-',
      // eventName: eventName from backend DTO or fallback to competition
      eventName: reg.eventName || reg.competition || '-',
      // mark: saved event-specific mark from the database, null renders as '-'
      mark: reg.mark !== undefined && reg.mark !== null ? reg.mark : null,
      eventId: reg.eventId || null,
      email: reg.email,
      phone: reg.phone,
      foodType: reg.foodType,
      registrationFee: reg.registrationFee,
      collegeRegistrationId: reg.collegeRegistrationId,
      registeredAt: reg.registeredAt,
      paymentStatus: reg.paymentStatus,
    }));
  },

  /**
   * Get unique event names from real registrations in the database.
   * Falls back to an empty array if the backend is unavailable.
   */
  getParticipantEvents: async () => {
    try {
      const realData = await adminService.getRegistrations({});
      if (!Array.isArray(realData)) return [];
      const events = Array.from(
        new Set(realData.map((r) => r.eventName || r.competition).filter(Boolean))
      );
      return events;
    } catch {
      return [];
    }
  },

  /**
   * Export participant list to Excel file with the exact required 7 columns:
   * 1. S.No
   * 2. Student Name
   * 3. College Name
   * 4. Lot Name
   * 5. Attendance Status
   * 6. Event Name
   * 7. Mark
   *
   * @param {Array} participants - Filtered list of participants
   * @param {string} filename - Target file name for download
   */
  exportToExcel: (participants = [], filename = 'Student_Registrations.xlsx') => {
    const exportData = participants.map((item, index) => ({
      'S.No': index + 1,
      'Student Name': item.studentName || '',
      'College Name': item.collegeName || '',
      'Lot Name': item.lotName || '-',
      'Attendance Status': item.attendanceStatus || '-',
      'Event Name': item.eventName || '-',
      'Mark': item.mark !== undefined && item.mark !== null ? item.mark : '-',
    }));

    const worksheet = XLSX.utils.json_to_sheet(exportData);

    // Set column widths for clean readability
    worksheet['!cols'] = [
      { wch: 8 },  // S.No
      { wch: 24 }, // Student Name
      { wch: 32 }, // College Name
      { wch: 14 }, // Lot Name
      { wch: 20 }, // Attendance Status
      { wch: 28 }, // Event Name
      { wch: 10 }, // Mark
    ];

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Participants');

    XLSX.writeFile(workbook, filename);
  },
};

export default participantService;
