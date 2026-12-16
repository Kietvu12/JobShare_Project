import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  normalizeCollaboratorList,
  extractCollaboratorsFromAssignments,
  rankCollaboratorsBySearch,
  mergeCollaboratorLists,
} from '../../utils/collaboratorSearch';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import apiService from '../../services/api';
import CvFilePreview from '../../component/Admin/CvFilePreview';
import { getJobApplicationStatus, getJobApplicationStatusOptions, getJobApplicationStatusLabelByLanguage, JOB_APPLICATION_STATUS_MAX } from '../../utils/jobApplicationStatus';
import { filterManagedCvsForCollaborator, parsePositiveIntId } from '../../utils/cvStatus';
import { useLanguage } from '../../context/LanguageContext';
import {
  ArrowLeft,
  User,
  Briefcase,
  Users,
  Calendar,
  DollarSign,
  FileText,
  Save,
  X,
  Search,
  Building2,
  Clock,
  CheckCircle,
  XCircle,
  AlertCircle,
  GraduationCap,
  Award,
  MapPin,
  Phone,
  Mail,
  Upload,
  Plus,
  Trash2,
  Edit,
  ChevronRight,
  ChevronLeft,
  ChevronsLeft,
  Check,
  Folder,
} from 'lucide-react';
import { uiText } from '../../utils/uiText.js';


const AdminAddNominationPage = () => {
  const navigate = useNavigate();
  const { language } = useLanguage();
  const { nominationId, jobId: jobIdFromParams } = useParams();
  const [searchParams] = useSearchParams();
  const jobIdFromQuery = searchParams.get('jobId');
  const jobId = jobIdFromParams || jobIdFromQuery;
  const [adminProfile, setAdminProfile] = useState(null);
  const [formData, setFormData] = useState({
    // Basic Information
    candidateId: '',
    candidateName: '',
    jobId: '',
    jobTitle: '',
    collaboratorId: '',
    collaboratorName: '',
    // Dates
    appliedDate: new Date().toISOString().split('T')[0],
    interviewDate: '',
    // Status – mặc định: Đang đợi xử lý hồ sơ WS
    status: 2,
    // Financial
    referralFee: '',
    yearlySalary: '',
    // Notes
    notes: '',
    // Required fields for API
    name: '',
    birthDate: '',
    gender: '', // 1: Nam, 2: Nữ
  });

  const [step, setStep] = useState('form'); // 'form' or 'confirm'
  const isEditMode = !!nominationId;
  /** Trạng thái đơn – state riêng cho ô select để không bị các setFormData khác ghi đè */
  const [nominationStatus, setNominationStatus] = useState(2);
  const [candidateTab, setCandidateTab] = useState('existing'); // 'existing' or 'new'
  const [candidateSearch, setCandidateSearch] = useState('');
  const [jobSearch, setJobSearch] = useState('');
  const [collaboratorSearch, setCollaboratorSearch] = useState('');
  const [showCandidateDropdown, setShowCandidateDropdown] = useState(false);
  const [showCollaboratorDropdown, setShowCollaboratorDropdown] = useState(false);
  const [candidates, setCandidates] = useState([]);
  const [candidatesLoading, setCandidatesLoading] = useState(false);
  const [jobs, setJobs] = useState([]);
  const [jobsPagination, setJobsPagination] = useState({
    currentPage: 1,
    itemsPerPage: 10,
    hasNext: false,
  });
  const jobListCursorChainRef = useRef([null]);
  const lastJobSearchForListRef = useRef('');
  const candidateDropdownRef = useRef(null);
  const collaboratorDropdownRef = useRef(null);
  const collaboratorDropdownLoadMoreRef = useRef(null);
  const [collaboratorsLoading, setCollaboratorsLoading] = useState(false);
  const [collaboratorsLoadingMore, setCollaboratorsLoadingMore] = useState(false);
  const [collaboratorPage, setCollaboratorPage] = useState(1);
  const [collaboratorHasMore, setCollaboratorHasMore] = useState(true);
  const [collaboratorLastQuery, setCollaboratorLastQuery] = useState('');
  const [jobsLoading, setJobsLoading] = useState(false);
  const [collaborators, setCollaborators] = useState([]);
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [selectedCandidate, setSelectedCandidate] = useState(null);
  const [selectedJob, setSelectedJob] = useState(null);
  const [editingCV, setEditingCV] = useState(false);
  const [cvEditData, setCvEditData] = useState({});
  const [savingCV, setSavingCV] = useState(false);
  const [cvSnapshots, setCvSnapshots] = useState([]);
  const [cvFoldersLoading, setCvFoldersLoading] = useState(false);
  const [selectedCvFolderPath, setSelectedCvFolderPath] = useState('');
  
  // Hover states
  const [hoveredBackButton, setHoveredBackButton] = useState(false);
  const [hoveredCancelButton, setHoveredCancelButton] = useState(false);
  const [hoveredSaveButton, setHoveredSaveButton] = useState(false);
  const [hoveredConfirmButton, setHoveredConfirmButton] = useState(false);
  const [hoveredEditCVButton, setHoveredEditCVButton] = useState(false);
  const [hoveredSaveCVButton, setHoveredSaveCVButton] = useState(false);
  const [hoveredCancelCVButton, setHoveredCancelCVButton] = useState(false);
  const [hoveredCreateJobButton, setHoveredCreateJobButton] = useState(false);
  const [hoveredSearchButton, setHoveredSearchButton] = useState(false);
  const [hoveredJobCardIndex, setHoveredJobCardIndex] = useState(null);
  const [hoveredRemoveJobButton, setHoveredRemoveJobButton] = useState(false);
  const [hoveredPaginationButton, setHoveredPaginationButton] = useState(null);
  const [hoveredAddEducationButton, setHoveredAddEducationButton] = useState(false);
  const [hoveredRemoveEducationButtonIndex, setHoveredRemoveEducationButtonIndex] = useState(null);
  const [hoveredAddWorkExperienceButton, setHoveredAddWorkExperienceButton] = useState(false);
  const [hoveredRemoveWorkExperienceButtonIndex, setHoveredRemoveWorkExperienceButtonIndex] = useState(null);
  const [hoveredAddCertificateButton, setHoveredAddCertificateButton] = useState(false);
  const [hoveredRemoveCertificateButtonIndex, setHoveredRemoveCertificateButtonIndex] = useState(null);
  const [hoveredAddLearnedToolButton, setHoveredAddLearnedToolButton] = useState(false);
  const [hoveredRemoveLearnedToolButtonIndex, setHoveredRemoveLearnedToolButtonIndex] = useState(null);
  const [hoveredAddExperienceToolButton, setHoveredAddExperienceToolButton] = useState(false);
  const [hoveredRemoveExperienceToolButtonIndex, setHoveredRemoveExperienceToolButtonIndex] = useState(null);
  const [hoveredRemoveCVButtonIndex, setHoveredRemoveCVButtonIndex] = useState(null);
  const [hoveredUploadArea, setHoveredUploadArea] = useState(false);
  const [hoveredTabExisting, setHoveredTabExisting] = useState(false);
  const [hoveredTabNew, setHoveredTabNew] = useState(false);
  const [hoveredCandidateDropdownItemIndex, setHoveredCandidateDropdownItemIndex] = useState(null);
  const [hoveredCollaboratorDropdownItemIndex, setHoveredCollaboratorDropdownItemIndex] = useState(null);
  const [previewOption, setPreviewOption] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');

  // New candidate form data
  const [newCandidateData, setNewCandidateData] = useState({
    nameKanji: '',
    nameKana: '',
    birthDate: '',
    age: '',
    gender: '',
    postalCode: '',
    address: '',
    addressOrigin: '',
    phone: '',
    email: '',
    passport: '',
    currentResidence: '',
    jpResidenceStatus: '',
    visaExpirationDate: '',
    otherCountry: '',
    spouse: '',
    educations: [],
    workExperiences: [],
    technicalSkills: '',
    certificates: [],
    careerSummary: '',
    strengths: '',
    motivation: '',
    currentSalary: '',
    desiredSalary: '',
    desiredPosition: '',
    desiredLocation: '',
    desiredStartDate: '',
    nyushaTime: '',
    interviewTime: '',
    learnedTools: [],
    experienceTools: [],
    jlptLevel: '',
    experienceYears: '',
    specialization: '',
    qualification: '',
    otherDocuments: '',
    notes: '',
  });
  const [cvFiles, setCvFiles] = useState([]);
  const [cvPreviews, setCvPreviews] = useState([]);
  const [isParsing, setIsParsing] = useState(false);
  const [parseProgress, setParseProgress] = useState({ current: 0, total: 0 });
  const [parseError, setParseError] = useState(null);
  const [parseSuccess, setParseSuccess] = useState(null);

  // API Base URL for CV parsing
  const API_BASE_URL = 'https://unboiled-nonprescriptive-hiedi.ngrok-free.dev';

  useEffect(() => {
    // Load admin profile to check role
    const loadAdminProfile = async () => {
      try {
        const response = await apiService.getAdminProfile();
        if (response.success && response.data?.admin) {
          setAdminProfile(response.data.admin);
        }
      } catch (error) {
        console.error('Error loading admin profile:', error);
      }
    };
    loadAdminProfile();
  }, []);

  const fetchCollaboratorPage = useCallback(async ({ page = 1, append = false, query = '' } = {}) => {
    const isAdminBackOffice = adminProfile?.role === 2;
    const q = query.trim();
    const limit = 20;
    const params = { page, limit, status: 1 };
    if (q) params.search = q;

    let list = [];
    if (isAdminBackOffice) {
      const response = await apiService.getMyAssignedCollaborators(params);
      if (response.success && response.data) {
        list = extractCollaboratorsFromAssignments(response);
      }
    } else {
      const response = await apiService.getCollaborators({
        ...params,
        sortBy: 'updatedAt',
        sortOrder: 'desc',
      });
      if (response.success && response.data) {
        list = normalizeCollaboratorList(response).filter((c) => c.status === 1);
      }
    }

    const ranked = rankCollaboratorsBySearch(q, list);
    setCollaborators((prev) => (append ? mergeCollaboratorLists(prev, ranked) : ranked));
    setCollaboratorHasMore(list.length >= limit);
    setCollaboratorLastQuery(q);
  }, [adminProfile]);

  useEffect(() => {
    if (adminProfile === null || !showCollaboratorDropdown) return undefined;
    const timer = setTimeout(async () => {
      setCollaboratorsLoading(true);
      setCollaboratorPage(1);
      setCollaboratorHasMore(true);
      try {
        await fetchCollaboratorPage({ page: 1, append: false, query: collaboratorSearch });
      } catch (error) {
        console.error('Error loading collaborators:', error);
        setCollaborators([]);
        setCollaboratorHasMore(false);
      } finally {
        setCollaboratorsLoading(false);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [adminProfile, showCollaboratorDropdown, collaboratorSearch, fetchCollaboratorPage]);

  useEffect(() => {
    const el = collaboratorDropdownLoadMoreRef.current;
    if (!el || !showCollaboratorDropdown || !collaboratorHasMore || collaboratorsLoading || collaboratorsLoadingMore) {
      return undefined;
    }
    const observer = new IntersectionObserver((entries) => {
      if (!entries[0]?.isIntersecting) return;
      if (collaboratorsLoadingMore || !collaboratorHasMore) return;
      setCollaboratorsLoadingMore(true);
      const nextPage = collaboratorPage + 1;
      fetchCollaboratorPage({ page: nextPage, append: true, query: collaboratorLastQuery })
        .then(() => setCollaboratorPage(nextPage))
        .catch((error) => {
          console.error('Error loading more collaborators:', error);
          setCollaboratorHasMore(false);
        })
        .finally(() => setCollaboratorsLoadingMore(false));
    }, { root: el.parentElement, threshold: 0.1 });
    observer.observe(el);
    return () => observer.disconnect();
  }, [
    showCollaboratorDropdown,
    collaboratorHasMore,
    collaboratorsLoading,
    collaboratorsLoadingMore,
    collaboratorPage,
    collaboratorLastQuery,
    fetchCollaboratorPage,
  ]);

  // Load candidates (toàn hệ thống hoặc lọc theo CTV) khi tab "có sẵn" + debounce tìm kiếm
  useEffect(() => {
    if (isEditMode || candidateTab !== 'existing') return;
    const timer = setTimeout(() => {
      loadCandidates(formData.collaboratorId || null, candidateSearch);
    }, candidateSearch.trim() ? 300 : 0);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formData.collaboratorId, candidateSearch, candidateTab, isEditMode]);

  useEffect(() => {
    if (!showCandidateDropdown) return;
    const handleClickOutside = (e) => {
      if (candidateDropdownRef.current && !candidateDropdownRef.current.contains(e.target)) {
        setShowCandidateDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showCandidateDropdown]);

  useEffect(() => {
    if (!showCollaboratorDropdown) return;
    const handleClickOutside = (e) => {
      if (collaboratorDropdownRef.current && !collaboratorDropdownRef.current.contains(e.target)) {
        setShowCollaboratorDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showCollaboratorDropdown]);

  useEffect(() => {
    loadJobs(1, jobSearch);
    if (nominationId) {
      loadNominationData();
    } else if (jobId) {
      // If jobId is provided in params or query, pre-select the job
      const preSelectJob = async () => {
        try {
          const jobResponse = await apiService.getAdminJobById(jobId);
          if (jobResponse.success && jobResponse.data?.job) {
            const job = jobResponse.data.job;
            setFormData(prev => ({
              ...prev,
              jobId: job.id,
              jobTitle: job.title,
            }));
            setSelectedJob(job);
            setJobSearch(job.title);
          }
        } catch (error) {
          console.error('Error loading job:', error);
        }
      };
      preSelectJob();
    }
  }, [nominationId, jobId]);

  // Build CV folder list from CV paths in DB when on confirm step and candidate (CV) is selected
  useEffect(() => {
    if (step !== 'confirm' || !selectedCandidate) {
      setCvSnapshots([]);
      setSelectedCvFolderPath('');
      setCvFoldersLoading(false);
      return;
    }
    setCvFoldersLoading(false);
    const originalFolderPath = selectedCandidate.cvOriginalPath || null;
    const templateFolderPath = selectedCandidate.curriculumVitae || null;
    const list = [];
    if (originalFolderPath || templateFolderPath) {
      list.push({
        dateTime: null,
        originalFolderPath,
        templateFolderPath,
      });
    }
    setCvSnapshots(list);
    if (list.length > 0) {
      const first = list[0];
      const path = first.originalFolderPath || first.templateFolderPath || '';
      setSelectedCvFolderPath(path ? String(path).replace(/\/+$/, '') : '');
    } else {
      setSelectedCvFolderPath('');
    }
  }, [step, selectedCandidate]);

  const loadNominationData = async () => {
    try {
      setLoading(true);
      const response = await apiService.getAdminJobApplicationById(nominationId);
      if (response.success && response.data?.jobApplication) {
        const app = response.data.jobApplication;
        // Trạng thái từ API – tránh bị ghi đè bởi các setFormData sau
        const statusNum = app.status != null && app.status !== '' ? Number(app.status) : 2;
        const safeStatus = (statusNum >= 1 && statusNum <= JOB_APPLICATION_STATUS_MAX) ? statusNum : 2;
        setNominationStatus(safeStatus);

        // Set job data first (kèm status để mọi prev sau đều giữ đúng)
        if (app.jobId) {
          const jobIdStr = app.jobId.toString();
          setFormData(prev => ({
            ...prev,
            jobId: jobIdStr,
            jobTitle: app.job?.title || '',
            status: safeStatus,
          }));
          
          // If job object exists, use it; otherwise load from API
          if (app.job && app.job.id) {
            setSelectedJob(app.job);
            setJobSearch(app.job.title || '');
          } else {
            // Load job details from API
            try {
              const jobResponse = await apiService.getAdminJobById(app.jobId);
              if (jobResponse.success && jobResponse.data?.job) {
                setSelectedJob(jobResponse.data.job);
                setJobSearch(jobResponse.data.job.title || '');
                setFormData(prev => ({
                  ...prev,
                  jobTitle: jobResponse.data.job.title || '',
                  status: safeStatus,
                }));
              } else {
                setJobSearch(`Job ID: ${app.jobId}`);
              }
            } catch (jobError) {
              console.error('Error loading job:', jobError);
              setJobSearch(`Job ID: ${app.jobId}`);
            }
          }
        }
        
        // Set candidate data
        if (app.cvCode && app.cv) {
          // If CV exists, load it and set as selected
          setCandidateTab('existing');
          setFormData(prev => ({
            ...prev,
            candidateId: app.cv.id?.toString() || '',
            candidateName: app.cv.name || app.cv.fullName || app.name || '',
            name: app.cv.name || app.cv.fullName || app.name || '',
            email: app.cv.email || '',
            phone: app.cv.phone || '',
            birthDate: app.cv.birthDate || app.birthDate || '',
            gender: app.cv.gender?.toString() || app.gender?.toString() || '',
            status: safeStatus,
          }));
          setSelectedCandidate(app.cv);
          setCandidateSearch(app.cv.name || app.cv.fullName || app.name || '');
          setCvEditData({
            name: app.cv.name || app.cv.fullName || '',
            furigana: app.cv.furigana || '',
            email: app.cv.email || '',
            phone: app.cv.phone || '',
            birthDate: app.cv.birthDate || '',
            age: app.cv.ages || app.cv.age || '',
            gender: app.cv.gender?.toString() || '',
            addressCurrent: app.cv.addressCurrent || app.cv.address || '',
            currentIncome: app.cv.currentIncome || app.cv.currentSalary || '',
            desiredIncome: app.cv.desiredIncome || app.cv.desiredSalary || '',
            desiredWorkLocation: app.cv.desiredWorkLocation || app.cv.desiredLocation || '',
            nyushaTime: app.cv.nyushaTime || '',
            strengths: app.cv.strengths || '',
            motivation: app.cv.motivation || '',
          });
        } else if (app.cvCode) {
          // If only cvCode exists, try to load CV by code
          try {
            const cvResponse = await apiService.getAdminCVs({ search: app.cvCode, limit: 1 });
            if (cvResponse.success && cvResponse.data?.cvs && cvResponse.data.cvs.length > 0) {
              const cv = cvResponse.data.cvs[0];
              setCandidateTab('existing');
              setFormData(prev => ({
                ...prev,
                candidateId: cv.id?.toString() || '',
                candidateName: cv.name || cv.fullName || app.name || '',
                name: cv.name || cv.fullName || app.name || '',
                email: cv.email || '',
                phone: cv.phone || '',
                birthDate: cv.birthDate || app.birthDate || '',
                gender: cv.gender?.toString() || app.gender?.toString() || '',
                status: safeStatus,
              }));
              setSelectedCandidate(cv);
              setCandidateSearch(cv.name || cv.fullName || app.name || '');
              setCvEditData({
                name: cv.name || cv.fullName || '',
                furigana: cv.furigana || '',
                email: cv.email || '',
                phone: cv.phone || '',
                birthDate: cv.birthDate || '',
                age: cv.ages || cv.age || '',
                gender: cv.gender?.toString() || '',
                addressCurrent: cv.addressCurrent || cv.address || '',
                currentIncome: cv.currentIncome || cv.currentSalary || '',
                desiredIncome: cv.desiredIncome || cv.desiredSalary || '',
                desiredWorkLocation: cv.desiredWorkLocation || cv.desiredLocation || '',
                nyushaTime: cv.nyushaTime || '',
                strengths: cv.strengths || '',
                motivation: cv.motivation || '',
              });
            } else {
              // Fallback: use data from application
              setCandidateTab('existing');
              setFormData(prev => ({
                ...prev,
                candidateName: app.name || '',
                name: app.name || '',
                birthDate: app.birthDate || '',
                gender: app.gender?.toString() || '',
                status: safeStatus,
              }));
              setCandidateSearch(app.name || '');
            }
          } catch (cvError) {
            console.error('Error loading CV by code:', cvError);
            // Fallback: use data from application
            setCandidateTab('existing');
            setFormData(prev => ({
              ...prev,
              candidateName: app.name || '',
              name: app.name || '',
              birthDate: app.birthDate || '',
              gender: app.gender?.toString() || '',
              status: safeStatus,
            }));
            setCandidateSearch(app.name || '');
          }
        } else {
          // No CV, use application data
          setCandidateTab('existing');
          setFormData(prev => ({
            ...prev,
            candidateName: app.name || '',
            name: app.name || '',
            birthDate: app.birthDate || '',
            gender: app.gender?.toString() || '',
            status: safeStatus,
          }));
          setCandidateSearch(app.name || '');
        }
        
        // Set other form data (status đã set ở safeStatus phía trên)
        setFormData(prev => ({
          ...prev,
          collaboratorId: app.collaboratorId?.toString() || '',
          collaboratorName: app.collaborator?.name || '',
          appliedDate: app.appliedAt ? app.appliedAt.split('T')[0] : new Date().toISOString().split('T')[0],
          interviewDate: app.interviewDate ? app.interviewDate.split('T')[0] : '',
          status: safeStatus,
          referralFee: app.referralFee || '',
          yearlySalary: app.yearlySalary || app.annualSalary || '',
          notes: app.notes || '',
        }));
        
        if (app.collaboratorId) {
          setCollaboratorSearch(app.collaborator?.name || '');
        }
      }
    } catch (error) {
      console.error('Error loading nomination data:', error);
      alert(uiText('Lỗi khi tải thông tin đơn tiến cử', 'Failed to load nomination information', '推薦情報の読み込みに失敗しました'));
    } finally {
      setLoading(false);
    }
  };

  const loadCandidates = async (collaboratorId = null, search = '') => {
    try {
      setCandidatesLoading(true);
      const cid = parsePositiveIntId(collaboratorId);
      const params = {
        limit: 100,
        sortBy: 'updatedAt',
        sortOrder: 'desc',
        // Chỉ hồ sơ hợp lệ (status=1)
        status: '1',
      };

      if (cid != null) {
        params.collaboratorId = cid;
      }

      const searchTrim = (search ?? '').trim();
      if (searchTrim) {
        params.search = searchTrim;
      }

      const response = await apiService.getAdminCVs(params);
      if (response.success && response.data) {
        const list = filterManagedCvsForCollaborator(response.data.cvs || [], {
          collaboratorId: cid,
        });
        setCandidates(list);
      } else {
        setCandidates([]);
      }
    } catch (error) {
      console.error('Error loading candidates:', error);
      setCandidates([]);
    } finally {
      setCandidatesLoading(false);
    }
  };

  const loadJobs = async (page = 1, search = '') => {
    try {
      setJobsLoading(true);
      const limit = Math.min(50, parseInt(jobsPagination.itemsPerPage, 10) || 10);
      const searchTrim = (search ?? '').trim();

      let chain = jobListCursorChainRef.current.slice();
      if (searchTrim !== lastJobSearchForListRef.current) {
        lastJobSearchForListRef.current = searchTrim;
        chain = [null];
        page = 1;
      }

      let targetPage = Math.max(1, parseInt(page, 10) || 1);
      if (targetPage === 1) {
        chain = [null];
      } else if (targetPage > chain.length) {
        targetPage = chain.length;
      }

      let reqCursor = chain[targetPage - 1];
      if (targetPage > 1 && (reqCursor === undefined || reqCursor === null)) {
        targetPage = Math.max(1, chain.length - 1);
        reqCursor = chain[targetPage - 1];
      }

      const params = {
        limit,
        status: 1,
        sortBy: 'createdAt',
        sortOrder: 'DESC'
      };
      if (searchTrim) params.search = searchTrim;
      if (reqCursor) params.cursor = reqCursor;

      console.log('[loadJobs] Loading jobs with params:', { ...params, cursor: reqCursor ? '(set)' : null });
      const response = await apiService.getAdminJobs(params);
      if (response.success && response.data) {
        const loaded = response.data.jobs || [];
        const pagination = response.data.pagination || {};
        const hasMore = !!pagination.hasMore;
        const nextCursor = pagination.nextCursor || null;
        console.log('[loadJobs] Loaded jobs:', loaded.length, 'Pagination:', pagination);

        const newChain = chain.slice(0, targetPage);
        if (hasMore && nextCursor) {
          newChain.push(nextCursor);
        }
        jobListCursorChainRef.current = newChain;

        setJobs(loaded);
        setJobsPagination((prev) => ({
          ...prev,
          currentPage: targetPage,
          itemsPerPage: limit,
          hasNext: hasMore
        }));
      } else {
        console.log('[loadJobs] No jobs found or error:', response);
        jobListCursorChainRef.current = [null];
        setJobs([]);
        setJobsPagination((prev) => ({
          ...prev,
          currentPage: 1,
          hasNext: false
        }));
      }
    } catch (error) {
      console.error('Error loading jobs:', error);
      jobListCursorChainRef.current = [null];
      setJobs([]);
      setJobsPagination((prev) => ({ ...prev, currentPage: 1, hasNext: false }));
    } finally {
      setJobsLoading(false);
    }
  };

  const handleJobSearch = () => {
    const newPage = 1;
    setJobsPagination(prev => ({ ...prev, currentPage: newPage }));
    loadJobs(newPage, jobSearch);
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleNewCandidateInputChange = (e) => {
    const { name, value } = e.target;
    setNewCandidateData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  // Helper function to merge parsed data with form structure
  const mergeResumeData = (parsedData) => {
    setNewCandidateData(prev => ({
      ...prev,
      nameKanji: parsedData.personal_info?.full_name_kanji || prev.nameKanji,
      nameKana: parsedData.personal_info?.full_name_kana || prev.nameKana,
      birthDate: parsedData.personal_info?.dob || prev.birthDate,
      age: parsedData.personal_info?.age || prev.age,
      gender: parsedData.personal_info?.gender || prev.gender,
      postalCode: parsedData.personal_info?.contact?.postal_code || prev.postalCode,
      address: parsedData.personal_info?.contact?.address || prev.address,
      phone: parsedData.personal_info?.contact?.phone || prev.phone,
      email: parsedData.personal_info?.contact?.email || prev.email,
      educations: parsedData.education_history?.length > 0 
        ? parsedData.education_history.map(edu => ({
            year: edu.year || '',
            month: edu.month || '',
            content: edu.content || ''
          }))
        : prev.educations,
      workExperiences: parsedData.employment_history_details?.length > 0
        ? parsedData.employment_history_details.map(emp => ({
            period: emp.period || '',
            company_name: emp.company_name || '',
            business_purpose: emp.business_purpose || '',
            scale_role: emp.scale_role || '',
            description: emp.description || '',
            tools_tech: emp.tools_tech || ''
          }))
        : prev.workExperiences,
      technicalSkills: parsedData.skills_and_certifications?.technical_skills || prev.technicalSkills,
      certificates: parsedData.skills_and_certifications?.licenses?.length > 0
        ? parsedData.skills_and_certifications.licenses.map(lic => ({
            year: lic.year || '',
            month: lic.month || '',
            name: lic.name || ''
          }))
        : prev.certificates,
      careerSummary: parsedData.self_promotion?.job_summary || prev.careerSummary,
      strengths: parsedData.self_promotion?.self_pr || prev.strengths,
      motivation: parsedData.self_promotion?.motivation || prev.motivation,
      currentSalary: parsedData.preferences?.current_salary || prev.currentSalary,
      desiredSalary: parsedData.preferences?.desired_salary || prev.desiredSalary,
      desiredPosition: parsedData.preferences?.desired_job || prev.desiredPosition,
      desiredLocation: parsedData.preferences?.desired_location || prev.desiredLocation,
      desiredStartDate: parsedData.preferences?.start_date || prev.desiredStartDate,
    }));
  };

  const handleFileUpload = async (e) => {
    const files = Array.from(e.target.files);
    if (files.length === 0) return;

    const pdfFiles = files.filter(f => f.type === 'application/pdf');
    if (pdfFiles.length === 0) {
      setParseError(uiText('Vui lòng chọn file PDF', 'Please select a PDF file', 'PDFファイルを選択してください'));
      return;
    }

    setCvFiles(prev => [...prev, ...pdfFiles]);
    setParseError(null);
    setParseSuccess(null);

    pdfFiles.forEach(file => {
      const reader = new FileReader();
      reader.onloadend = () => {
        setCvPreviews(prev => [...prev, { name: file.name, url: reader.result }]);
      };
      reader.readAsDataURL(file);
    });

    setIsParsing(true);
    setParseProgress({ current: 0, total: pdfFiles.length });

    let successCount = 0;
    let errorMessages = [];

    for (let i = 0; i < pdfFiles.length; i++) {
      const file = pdfFiles[i];
      setParseProgress({ current: i + 1, total: pdfFiles.length });

      try {
        const formDataUpload = new FormData();
        formDataUpload.append('file', file);

        const response = await fetch(`${API_BASE_URL}/resume/parse`, {
          method: 'POST',
          body: formDataUpload,
        });

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.detail || uiText(`Lỗi khi phân tích ${file.name}`, `Error analyzing ${file.name}`, `${file.name}の解析中にエラーが発生しました`));
        }

        const resumeData = await response.json();
        mergeResumeData(resumeData);
        successCount++;
      } catch (err) {
        console.error(`Error parsing ${file.name}:`, err);
        errorMessages.push(`${file.name}: ${err.message}`);
      }
    }

    setIsParsing(false);

    if (successCount > 0) {
      setParseSuccess(uiText(`Đã trích xuất dữ liệu từ ${successCount}/${pdfFiles.length} file CV thành công!`, `Successfully extracted data from ${successCount}/${pdfFiles.length} CV file(s)!`, `${successCount}/${pdfFiles.length}件のCVファイルからデータを抽出しました！`));
    }
    if (errorMessages.length > 0) {
      setParseError(errorMessages.join('\n'));
    }
  };

  const handleRemoveCV = (index) => {
    if (index !== undefined) {
      setCvFiles(prev => prev.filter((_, i) => i !== index));
      setCvPreviews(prev => prev.filter((_, i) => i !== index));
    } else {
      setCvFiles([]);
      setCvPreviews([]);
    }
    setParseError(null);
    setParseSuccess(null);
  };

  // Education handlers
  const handleAddEducation = () => {
    setNewCandidateData(prev => ({
      ...prev,
      educations: [...prev.educations, { year: '', month: '', content: '' }]
    }));
  };

  const updateEducation = (index, field, value) => {
    const updated = [...newCandidateData.educations];
    updated[index][field] = value;
    setNewCandidateData(prev => ({ ...prev, educations: updated }));
  };

  const removeEducation = (index) => {
    setNewCandidateData(prev => ({
      ...prev,
      educations: prev.educations.filter((_, i) => i !== index)
    }));
  };

  // Employment handlers
  const handleAddWorkExperience = () => {
    setNewCandidateData(prev => ({
      ...prev,
      workExperiences: [...prev.workExperiences, {
        period: '',
        company_name: '',
        business_purpose: '',
        scale_role: '',
        description: '',
        tools_tech: ''
      }]
    }));
  };

  const updateEmployment = (index, field, value) => {
    const updated = [...newCandidateData.workExperiences];
    updated[index][field] = value;
    setNewCandidateData(prev => ({ ...prev, workExperiences: updated }));
  };

  const removeEmployment = (index) => {
    setNewCandidateData(prev => ({
      ...prev,
      workExperiences: prev.workExperiences.filter((_, i) => i !== index)
    }));
  };

  // Certificate handlers
  const handleAddCertificate = () => {
    setNewCandidateData(prev => ({
      ...prev,
      certificates: [...prev.certificates, { year: '', month: '', name: '' }]
    }));
  };

  const updateCertificate = (index, field, value) => {
    const updated = [...newCandidateData.certificates];
    updated[index][field] = value;
    setNewCandidateData(prev => ({ ...prev, certificates: updated }));
  };

  const removeCertificate = (index) => {
    setNewCandidateData(prev => ({
      ...prev,
      certificates: prev.certificates.filter((_, i) => i !== index)
    }));
  };

  // Tools handlers
  const handleAddLearnedTool = () => {
    setNewCandidateData(prev => ({
      ...prev,
      learnedTools: [...prev.learnedTools, '']
    }));
  };

  const updateLearnedTool = (index, value) => {
    const updated = [...newCandidateData.learnedTools];
    updated[index] = value;
    setNewCandidateData(prev => ({ ...prev, learnedTools: updated }));
  };

  const removeLearnedTool = (index) => {
    setNewCandidateData(prev => ({
      ...prev,
      learnedTools: prev.learnedTools.filter((_, i) => i !== index)
    }));
  };

  const handleAddExperienceTool = () => {
    setNewCandidateData(prev => ({
      ...prev,
      experienceTools: [...prev.experienceTools, '']
    }));
  };

  const updateExperienceTool = (index, value) => {
    const updated = [...newCandidateData.experienceTools];
    updated[index] = value;
    setNewCandidateData(prev => ({ ...prev, experienceTools: updated }));
  };

  const removeExperienceTool = (index) => {
    setNewCandidateData(prev => ({
      ...prev,
      experienceTools: prev.experienceTools.filter((_, i) => i !== index)
    }));
  };

  const handleCandidateSelect = async (candidate) => {
    try {
      // Load full candidate data
      const cvResponse = await apiService.getAdminCVById(candidate.id);
      const fullCandidate = cvResponse.success && cvResponse.data?.cv ? cvResponse.data.cv : candidate;
      
      setFormData(prev => ({
        ...prev,
        candidateId: candidate.id,
        candidateName: candidate.fullName || candidate.name,
        name: candidate.fullName || candidate.name,
        email: candidate.email || '',
        phone: candidate.phone || '',
        birthDate: candidate.birthDate || '',
        gender: candidate.gender || '',
      }));
      setSelectedCandidate(fullCandidate);
      setCvEditData({
        name: fullCandidate.name || fullCandidate.fullName || '',
        furigana: fullCandidate.furigana || '',
        email: fullCandidate.email || '',
        phone: fullCandidate.phone || '',
        birthDate: fullCandidate.birthDate || '',
        age: fullCandidate.age || fullCandidate.ages || '',
        gender: fullCandidate.gender?.toString() || '',
        addressCurrent: fullCandidate.addressCurrent || fullCandidate.address || '',
        currentIncome: fullCandidate.currentIncome || fullCandidate.currentSalary || '',
        desiredIncome: fullCandidate.desiredIncome || fullCandidate.desiredSalary || '',
        desiredWorkLocation: fullCandidate.desiredWorkLocation || fullCandidate.desiredLocation || '',
        nyushaTime: fullCandidate.nyushaTime || '',
        strengths: fullCandidate.strengths || '',
        motivation: fullCandidate.motivation || '',
      });
      setCandidateSearch(candidate.fullName || candidate.name);
      setShowCandidateDropdown(false);
      // Clear errors
      if (errors.candidateId) {
        setErrors(prev => ({ ...prev, candidateId: '' }));
      }
    } catch (error) {
      console.error('Error loading candidate:', error);
      // Fallback to basic data
      setFormData(prev => ({
        ...prev,
        candidateId: candidate.id,
        candidateName: candidate.fullName || candidate.name,
        name: candidate.fullName || candidate.name,
        email: candidate.email || '',
        phone: candidate.phone || '',
        birthDate: candidate.birthDate || '',
        gender: candidate.gender || '',
      }));
      setSelectedCandidate(candidate);
      setCandidateSearch(candidate.fullName || candidate.name);
      setShowCandidateDropdown(false);
    }
  };

  const handleJobSelect = async (job) => {
    try {
      // Load full job data
      const jobResponse = await apiService.getAdminJobById(job.id);
      const fullJob = jobResponse.success && jobResponse.data?.job ? jobResponse.data.job : job;
      
      setFormData(prev => ({
        ...prev,
        jobId: job.id,
        jobTitle: job.title,
      }));
      setSelectedJob(fullJob);
      setJobSearch(job.title);
      // Clear errors
      if (errors.jobId) {
        setErrors(prev => ({ ...prev, jobId: '' }));
      }
    } catch (error) {
      console.error('Error loading job:', error);
      // Fallback to basic data
      setFormData(prev => ({
        ...prev,
        jobId: job.id,
        jobTitle: job.title,
      }));
      setSelectedJob(job);
      setJobSearch(job.title);
    }
  };

  const handleCollaboratorSelect = (collaborator) => {
    const selectedId = parsePositiveIntId(collaborator?.id);
    setCandidates([]);
    setFormData(prev => ({
      ...prev,
      collaboratorId: selectedId != null ? String(selectedId) : '',
      collaboratorName: collaborator.name,
      candidateId: '',
      candidateName: '',
      name: '',
      email: '',
      phone: '',
      birthDate: '',
      gender: '',
    }));
    setCollaboratorSearch(collaborator.name);
    setShowCollaboratorDropdown(false);
    setSelectedCandidate(null);
    setCandidateSearch('');
  };

  const handleCollaboratorClear = () => {
    setCandidates([]);
    setFormData(prev => ({
      ...prev,
      collaboratorId: '',
      collaboratorName: '',
      candidateId: '',
      candidateName: '',
      name: '',
      email: '',
      phone: '',
      birthDate: '',
      gender: '',
    }));
    setSelectedCandidate(null);
    setCollaboratorSearch('');
    setCandidateSearch('');
    setShowCollaboratorDropdown(false);
  };

  const filteredCandidates = candidates.filter(c => {
    const searchLower = candidateSearch.toLowerCase();
    return (
      (c.fullName || c.name || '').toLowerCase().includes(searchLower) ||
      (c.code || c.id || '').toString().includes(candidateSearch) ||
      (c.email || '').toLowerCase().includes(searchLower)
    );
  });


  const validateForm = () => {
    const newErrors = {};

    if (!formData.jobId) {
      newErrors.jobId = uiText('Công việc là bắt buộc', 'Job is required', '求人は必須です');
    }

    if (!formData.candidateId && !formData.name) {
      newErrors.candidateId = uiText('Ứng viên là bắt buộc', 'Candidate is required', '候補者は必須です');
    }

    // Nếu không chọn CV có sẵn, cần có name, birthDate, gender
    if (!formData.candidateId) {
      if (candidateTab === 'new') {
        if (!newCandidateData.nameKanji || !newCandidateData.nameKanji.trim()) {
          newErrors.nameKanji = uiText('Tên ứng viên (Kanji) là bắt buộc', 'Candidate name (Kanji) is required', '候補者名（漢字）は必須です');
        }
        if (!newCandidateData.email || !newCandidateData.email.trim()) {
          newErrors.email = uiText('Email là bắt buộc', 'Email is required', 'メールアドレスは必須です');
        }
      } else {
        if (!formData.name || !formData.name.trim()) {
          newErrors.name = uiText('Tên ứng viên là bắt buộc', 'Candidate name is required', '候補者名は必須です');
        }
        if (!formData.birthDate) {
          newErrors.birthDate = uiText('Ngày sinh là bắt buộc', 'Date of birth is required', '生年月日は必須です');
        }
        if (!formData.gender) {
          newErrors.gender = uiText('Giới tính là bắt buộc', 'Gender is required', '性別は必須です');
        }
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleGoToConfirm = () => {
    if (!validateForm()) {
      return;
    }

    // Validate jobId is present
    if (!formData.jobId) {
      alert(uiText('ID việc làm là bắt buộc', 'Job ID is required', '求人IDは必須です'));
      setErrors(prev => ({ ...prev, jobId: uiText('ID việc làm là bắt buộc', 'Job ID is required', '求人IDは必須です') }));
      return;
    }

    // Ensure we have selected job and candidate data
    if (!selectedJob && formData.jobId) {
      const job = jobs.find(j => j.id === formData.jobId || j.id.toString() === formData.jobId.toString());
      if (job) {
        setSelectedJob(job);
      } else {
        // Try to load job from API
        apiService.getAdminJobById(formData.jobId).then(response => {
          if (response.success && response.data?.job) {
            setSelectedJob(response.data.job);
          }
        }).catch(err => {
          console.error('Error loading job:', err);
        });
      }
    }
    if (!selectedCandidate && formData.candidateId) {
      const candidate = candidates.find(c => c.id === formData.candidateId || c.id.toString() === formData.candidateId.toString());
      if (candidate) {
        setSelectedCandidate(candidate);
        setCvEditData({
          name: candidate.name || candidate.fullName || '',
          furigana: candidate.furigana || '',
          email: candidate.email || '',
          phone: candidate.phone || '',
          birthDate: candidate.birthDate || '',
          age: candidate.age || candidate.ages || '',
          gender: candidate.gender?.toString() || '',
          addressCurrent: candidate.addressCurrent || candidate.address || '',
          currentIncome: candidate.currentIncome || candidate.currentSalary || '',
          desiredIncome: candidate.desiredIncome || candidate.desiredSalary || '',
          desiredWorkLocation: candidate.desiredWorkLocation || candidate.desiredLocation || '',
          nyushaTime: candidate.nyushaTime || '',
          strengths: candidate.strengths || '',
          motivation: candidate.motivation || '',
        });
      }
    }
    setStep('confirm');
  };

  const handleSaveCVEdit = async () => {
    if (!formData.candidateId) return;

    try {
      setSavingCV(true);
      const updateFormData = new FormData();
      
      // Map edited data to form fields
      updateFormData.append('nameKanji', cvEditData.name || '');
      updateFormData.append('nameKana', cvEditData.furigana || '');
      updateFormData.append('email', cvEditData.email || '');
      updateFormData.append('phone', cvEditData.phone || '');
      updateFormData.append('birthDate', cvEditData.birthDate || '');
      updateFormData.append('age', cvEditData.age || '');
      updateFormData.append('gender', cvEditData.gender || '');
      updateFormData.append('address', cvEditData.addressCurrent || '');
      updateFormData.append('currentSalary', cvEditData.currentIncome || '');
      updateFormData.append('desiredSalary', cvEditData.desiredIncome || '');
      updateFormData.append('desiredLocation', cvEditData.desiredWorkLocation || '');
      updateFormData.append('nyushaTime', cvEditData.nyushaTime || '');
      updateFormData.append('strengths', cvEditData.strengths || '');
      updateFormData.append('motivation', cvEditData.motivation || '');

      const response = await apiService.updateAdminCV(formData.candidateId, updateFormData);
      
      if (response.success) {
        // Reload candidate data
        const cvResponse = await apiService.getAdminCVById(formData.candidateId);
        if (cvResponse.success && cvResponse.data?.cv) {
          setSelectedCandidate(cvResponse.data.cv);
          setCvEditData({
            name: cvResponse.data.cv.name || cvResponse.data.cv.fullName || '',
            furigana: cvResponse.data.cv.furigana || '',
            email: cvResponse.data.cv.email || '',
            phone: cvResponse.data.cv.phone || '',
            birthDate: cvResponse.data.cv.birthDate || '',
            age: cvResponse.data.cv.age || cvResponse.data.cv.ages || '',
            gender: cvResponse.data.cv.gender?.toString() || '',
            addressCurrent: cvResponse.data.cv.addressCurrent || cvResponse.data.cv.address || '',
            currentIncome: cvResponse.data.cv.currentIncome || cvResponse.data.cv.currentSalary || '',
            desiredIncome: cvResponse.data.cv.desiredIncome || cvResponse.data.cv.desiredSalary || '',
            desiredWorkLocation: cvResponse.data.cv.desiredWorkLocation || cvResponse.data.cv.desiredLocation || '',
            nyushaTime: cvResponse.data.cv.nyushaTime || '',
            strengths: cvResponse.data.cv.strengths || '',
            motivation: cvResponse.data.cv.motivation || '',
          });
        }
        setEditingCV(false);
        alert(uiText('Đã cập nhật thông tin ứng viên thành công!', 'Candidate information updated successfully!', '候補者情報を更新しました！'));
      } else {
        alert(response.message || uiText('Có lỗi xảy ra khi cập nhật thông tin', 'An error occurred while updating the information', '情報の更新中にエラーが発生しました'));
      }
    } catch (error) {
      console.error('Error saving CV edit:', error);
      alert(error.message || uiText('Có lỗi xảy ra khi cập nhật thông tin', 'An error occurred while updating the information', '情報の更新中にエラーが発生しました'));
    } finally {
      setSavingCV(false);
    }
  };

  const handleSubmit = async (e) => {
    if (e) e.preventDefault();
    
    // Validate jobId is present
    if (!formData.jobId) {
      alert(uiText('ID việc làm là bắt buộc', 'Job ID is required', '求人IDは必須です'));
      setErrors(prev => ({ ...prev, jobId: uiText('ID việc làm là bắt buộc', 'Job ID is required', '求人IDは必須です') }));
      return;
    }

    if (!validateForm()) {
      return;
    }

    try {
      setLoading(true);
      
      // Required fields - ensure jobId is present
      const jobIdToSubmit = formData.jobId || (selectedJob?.id);
      if (!jobIdToSubmit) {
        alert(uiText('ID việc làm là bắt buộc. Vui lòng chọn lại công việc.', 'Job ID is required. Please select the job again.', '求人IDは必須です。求人を選択し直してください。'));
        setLoading(false);
        setStep('form');
        return;
      }
      
      // For update, backend expects JSON (req.body), not FormData
      // For create, we can use FormData if needed
      if (nominationId) {
        // Update: Use JSON object
        const updateData = {
          jobId: parseInt(jobIdToSubmit),
        };
        
        // Add cvCode if candidate is selected
        if (selectedCandidate?.code) {
          updateData.cvCode = selectedCandidate.code;
        } else if (formData.candidateId && selectedCandidate) {
          updateData.cvCode = selectedCandidate.code || formData.candidateId;
        }
        
        if (formData.collaboratorId) {
          updateData.collaboratorId = parseInt(formData.collaboratorId);
        }
        
        if (formData.appliedDate) {
          updateData.appliedAt = formData.appliedDate;
        }
        if (formData.interviewDate) {
          updateData.interviewDate = formData.interviewDate;
        }
        
        // Status – chỉ gửi khi là số 1–16, tránh gửi null/undefined
        const statusNum = typeof formData.status === 'string' ? parseInt(formData.status, 10) : formData.status;
        if (statusNum >= 1 && statusNum <= JOB_APPLICATION_STATUS_MAX) {
          updateData.status = statusNum;
        }
        
        // Financial
        if (formData.referralFee) updateData.referralFee = parseFloat(formData.referralFee);
        if (formData.yearlySalary) updateData.yearlySalary = parseFloat(formData.yearlySalary);
        
        // Notes
        if (formData.notes) updateData.notes = formData.notes;
        
        const response = await apiService.updateAdminJobApplication(nominationId, updateData);
        if (response.success) {
          alert(uiText('Đơn tiến cử đã được cập nhật thành công!', 'Nomination updated successfully!', '推薦を更新しました！'));
          navigate(`/admin/nominations/${nominationId}`);
        } else {
          alert(response.message || uiText('Có lỗi xảy ra khi cập nhật đơn tiến cử', 'An error occurred while updating the nomination', '推薦の更新中にエラーが発生しました'));
        }
        setLoading(false);
        return;
      }
      
      // Create: Use JSON object (backend expects JSON, not FormData)
      // First, handle new candidate creation if needed
      if (candidateTab === 'new' && !formData.candidateId) {
        // Create CV storage first if creating new candidate
        const cvFormData = new FormData();
        
        // Map frontend field names to backend field names
        // Personal info
        cvFormData.append('nameKanji', newCandidateData.nameKanji || '');
        cvFormData.append('nameKana', newCandidateData.nameKana || '');
        cvFormData.append('birthDate', newCandidateData.birthDate || '');
        cvFormData.append('age', newCandidateData.age || '');
        // Gender: convert from "男"/"女" to 1/2
        let genderValue = newCandidateData.gender || '';
        if (genderValue === '男') genderValue = '1';
        else if (genderValue === '女') genderValue = '2';
        cvFormData.append('gender', genderValue);
        
        // Contact info
        cvFormData.append('postalCode', newCandidateData.postalCode || '');
        cvFormData.append('address', newCandidateData.address || ''); // Backend will map to addressCurrent
        cvFormData.append('phone', newCandidateData.phone || '');
        cvFormData.append('email', newCandidateData.email || '');
        
        // Additional personal info
        cvFormData.append('addressOrigin', newCandidateData.addressOrigin || '');
        cvFormData.append('passport', newCandidateData.passport || '');
        cvFormData.append('currentResidence', newCandidateData.currentResidence || '');
        cvFormData.append('jpResidenceStatus', newCandidateData.jpResidenceStatus || '');
        cvFormData.append('visaExpirationDate', newCandidateData.visaExpirationDate || '');
        cvFormData.append('otherCountry', newCandidateData.otherCountry || '');
        cvFormData.append('spouse', newCandidateData.spouse || '');
        
        // JSON fields - send as JSON strings (backend will parse)
        cvFormData.append('educations', JSON.stringify(newCandidateData.educations || []));
        cvFormData.append('workExperiences', JSON.stringify(newCandidateData.workExperiences || []));
        cvFormData.append('certificates', JSON.stringify(newCandidateData.certificates || []));
        if (newCandidateData.learnedTools && newCandidateData.learnedTools.length > 0) {
          cvFormData.append('learnedTools', JSON.stringify(newCandidateData.learnedTools));
        }
        if (newCandidateData.experienceTools && newCandidateData.experienceTools.length > 0) {
          cvFormData.append('experienceTools', JSON.stringify(newCandidateData.experienceTools));
        }
        
        // Skills and summary
        cvFormData.append('technicalSkills', newCandidateData.technicalSkills || '');
        if (newCandidateData.jlptLevel) cvFormData.append('jlptLevel', newCandidateData.jlptLevel);
        if (newCandidateData.experienceYears) cvFormData.append('experienceYears', newCandidateData.experienceYears);
        if (newCandidateData.specialization) cvFormData.append('specialization', newCandidateData.specialization);
        if (newCandidateData.qualification) cvFormData.append('qualification', newCandidateData.qualification);
        cvFormData.append('careerSummary', newCandidateData.careerSummary || '');
        cvFormData.append('strengths', newCandidateData.strengths || '');
        cvFormData.append('motivation', newCandidateData.motivation || '');
        
        // Preferences
        cvFormData.append('currentSalary', newCandidateData.currentSalary || '');
        cvFormData.append('desiredSalary', newCandidateData.desiredSalary || '');
        cvFormData.append('desiredPosition', newCandidateData.desiredPosition || '');
        cvFormData.append('desiredLocation', newCandidateData.desiredLocation || '');
        cvFormData.append('desiredStartDate', newCandidateData.desiredStartDate || '');
        cvFormData.append('nyushaTime', newCandidateData.nyushaTime || '');
        cvFormData.append('interviewTime', newCandidateData.interviewTime || '');
        
        // Additional fields
        cvFormData.append('otherDocuments', newCandidateData.otherDocuments || '');
        cvFormData.append('notes', newCandidateData.notes || '');
        
        // Collaborator ID (if provided)
        if (formData.collaboratorId) {
          cvFormData.append('collaboratorId', formData.collaboratorId);
        }
        
        // File upload
        if (cvFiles.length > 0) {
          cvFiles.forEach((file) => {
            cvFormData.append('cvFile', file);
          });
        }

        const cvResponse = await apiService.createAdminCV(cvFormData);
        if (cvResponse.success && cvResponse.data?.cv?.id) {
          setFormData(prev => ({ ...prev, candidateId: cvResponse.data.cv.id }));
          // Update selectedCandidate with new CV data
          setSelectedCandidate(cvResponse.data.cv);
        } else {
          alert(uiText('Có lỗi xảy ra khi tạo hồ sơ ứng viên', 'An error occurred while creating the candidate profile', '候補者プロフィールの作成中にエラーが発生しました'));
          setLoading(false);
          return;
        }
      }
      
      // Build JSON payload for job application
      const jobApplicationData = {
        jobId: parseInt(jobIdToSubmit)
      };
      
      // Add cvCode if candidate is selected
      if (formData.candidateId && selectedCandidate) {
        const cvCode = selectedCandidate.code || formData.candidateId;
        if (cvCode) {
          jobApplicationData.cvCode = cvCode;
        }
      }
      
      // Add collaboratorId if provided
      if (formData.collaboratorId) {
        jobApplicationData.collaboratorId = parseInt(formData.collaboratorId);
      }
      
      // Candidate info (if no cvCode but have candidate data)
      if (!jobApplicationData.cvCode) {
        const candidateData = editingCV && Object.keys(cvEditData).length > 0 ? cvEditData : {
          name: formData.name || selectedCandidate?.name || selectedCandidate?.fullName || '',
          birthDate: formData.birthDate || selectedCandidate?.birthDate || '',
          gender: formData.gender || selectedCandidate?.gender?.toString() || '',
          email: formData.email || selectedCandidate?.email || '',
          phone: formData.phone || selectedCandidate?.phone || '',
        };
        
        if (candidateData.name) jobApplicationData.name = candidateData.name;
        if (candidateData.birthDate) jobApplicationData.birthDate = candidateData.birthDate;
        if (candidateData.gender) jobApplicationData.gender = candidateData.gender;
        if (candidateData.email) jobApplicationData.email = candidateData.email;
        if (candidateData.phone) jobApplicationData.phone = candidateData.phone;
      }
      
      // Dates
      if (formData.appliedDate) {
        jobApplicationData.appliedAt = formData.appliedDate;
      }
      if (formData.interviewDate) {
        jobApplicationData.interviewDate = formData.interviewDate;
      }
      
      // Status – luôn gửi số 1–16, mặc định 2
      const statusNum = typeof formData.status === 'string' ? parseInt(formData.status, 10) : formData.status;
      jobApplicationData.status = (statusNum >= 1 && statusNum <= JOB_APPLICATION_STATUS_MAX) ? statusNum : 2;
      
      // Financial
      if (formData.referralFee) {
        jobApplicationData.referralFee = parseFloat(formData.referralFee);
      }
      if (formData.yearlySalary) {
        jobApplicationData.yearlySalary = parseFloat(formData.yearlySalary);
      }
      
      // Notes
      if (formData.notes) {
        jobApplicationData.notes = formData.notes;
      }

      // CV folder path (khi đã chọn folder tại bước xác nhận)
      if (selectedCvFolderPath && selectedCvFolderPath.trim()) {
        jobApplicationData.cvPath = selectedCvFolderPath.trim();
      }

      // Create job application with JSON payload
      const response = await apiService.createAdminJobApplication(jobApplicationData);
      if (response.success) {
        alert(uiText('Đơn tiến cử đã được tạo thành công!', 'Nomination created successfully!', '推薦を作成しました！'));
        navigate('/admin/nominations');
      } else {
        alert(response.message || uiText('Có lỗi xảy ra khi tạo đơn tiến cử', 'An error occurred while creating the nomination', '推薦の作成中にエラーが発生しました'));
      }
    } catch (error) {
      console.error('Error creating nomination:', error);
      alert(error.message || uiText('Có lỗi xảy ra khi tạo đơn tiến cử', 'An error occurred while creating the nomination', '推薦の作成中にエラーが発生しました'));
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = () => {
    if (window.confirm(uiText('Bạn có chắc muốn hủy? Dữ liệu chưa lưu sẽ bị mất.', 'Are you sure you want to cancel? Unsaved data will be lost.', 'キャンセルしますか？保存されていないデータは失われます。'))) {
      navigate(nominationId ? `/admin/nominations/${nominationId}` : '/admin/nominations');
    }
  };

  const getStatusIcon = (statusNum) => {
    const info = getJobApplicationStatus(statusNum);
    switch (info.category) {
      case 'success':
        return <CheckCircle className="w-3.5 h-3.5" />;
      case 'rejected':
      case 'cancelled':
        return <XCircle className="w-3.5 h-3.5" />;
      case 'interview':
        return <AlertCircle className="w-3.5 h-3.5" />;
      default:
        return <Clock className="w-3.5 h-3.5" />;
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return '—';
    try {
      const date = new Date(dateString);
      return date.toLocaleDateString('vi-VN', { year: 'numeric', month: '2-digit', day: '2-digit' });
    } catch (e) {
      return dateString;
    }
  };

  const formatGender = (gender) => {
    if (gender === '1' || gender === 1) return 'Nam';
    if (gender === '2' || gender === 2) return uiText('Nữ', 'Female', '女性');
    return '—';
  };

  // Confirmation Step
  if (step === 'confirm') {
    const folderOptions = [];
    for (const snap of cvSnapshots) {
      if (snap.originalFolderPath) {
        folderOptions.push({
          path: snap.originalFolderPath.replace(/\/+$/, ''),
          label: 'CV_original',
          kind: 'original',
        });
      }
      if (snap.templateFolderPath) {
        const base = snap.templateFolderPath.replace(/\/+$/, '');
        for (const tpl of ['Common', 'IT', 'Technical']) {
          folderOptions.push({
            path: `${base}/${tpl}`,
            label: `CV_Template / ${tpl}`,
            kind: 'template',
            template: tpl,
          });
        }
      }
    }

    const handlePreviewFolder = async (opt, event) => {
      if (event) event.stopPropagation();
      if (!selectedCandidate) return;
      try {
        let url = null;
        if (opt.kind === 'original') {
          url = await apiService.getAdminCVFileUrl(selectedCandidate.id, 'cvOriginalPath', 'view', { index: 0 });
        } else if (opt.kind === 'template') {
          url = await apiService.getAdminCVFileUrl(selectedCandidate.id, 'curriculumVitae', 'view', {
            template: opt.template,
            document: 'rirekisho',
          });
        }
        if (url) {
          setPreviewOption(opt);
          setPreviewUrl(url);
        } else {
          alert(uiText('Không tìm thấy file CV để xem.', 'CV file to view not found.', '閲覧するCVファイルが見つかりません。'));
        }
      } catch (err) {
        console.error('Error opening CV preview:', err);
        alert(uiText('Không mở được file CV. Vui lòng thử lại.', 'Unable to open the CV file. Please try again.', 'CVファイルを開けませんでした。もう一度お試しください。'));
      }
    };

    return (
      <div className="h-full flex flex-col overflow-hidden">
        <div className="flex-1 overflow-y-auto min-h-0 px-2 sm:px-3 py-1.5 space-y-3">
          <div className="rounded-lg p-3 border flex items-center justify-between flex-shrink-0" style={{ backgroundColor: 'white', borderColor: '#e5e7eb' }}>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setStep('form')}
                onMouseEnter={() => setHoveredBackButton(true)}
                onMouseLeave={() => setHoveredBackButton(false)}
                className="p-1.5 rounded-lg transition-colors"
                style={{ backgroundColor: hoveredBackButton ? '#f3f4f6' : 'transparent' }}
              >
                <ArrowLeft className="w-4 h-4" style={{ color: '#4b5563' }} />
              </button>
              <div>
                <h1 className="text-base font-bold" style={{ color: '#111827' }}>{uiText('Xác nhận tiến cử', 'Confirm nomination', '推薦の確認')}</h1>
                <p className="text-[10px] sm:text-xs mt-0.5" style={{ color: '#6b7280' }}>{uiText('Kiểm tra và chỉnh sửa thông tin trước khi tiến cử', 'Review and edit the information before nominating', '推薦前に情報を確認・編集してください')}</p>
              </div>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setStep('form')}
                onMouseEnter={() => setHoveredCancelButton(true)}
                onMouseLeave={() => setHoveredCancelButton(false)}
                className="px-3 py-1.5 rounded-full text-[11px] sm:text-xs font-semibold transition-colors flex items-center gap-1.5"
                style={{ backgroundColor: hoveredCancelButton ? '#e5e7eb' : '#f3f4f6', color: '#374151' }}
              >
                <X className="w-3.5 h-3.5" />
                {uiText('Quay lại', 'Back', '戻る')}
              </button>
              <button
                type="button"
                onClick={handleSubmit}
                disabled={loading || editingCV}
                onMouseEnter={() => !loading && !editingCV && setHoveredConfirmButton(true)}
                onMouseLeave={() => setHoveredConfirmButton(false)}
                className="px-3 py-1.5 rounded-full text-[11px] sm:text-xs font-semibold transition-colors flex items-center gap-1.5"
                style={{
                  backgroundColor: loading || editingCV ? '#86efac' : (hoveredConfirmButton ? '#15803d' : '#16a34a'),
                  color: 'white',
                  opacity: loading || editingCV ? 0.5 : 1,
                  cursor: loading || editingCV ? 'not-allowed' : 'pointer'
                }}
              >
                <Save className="w-3.5 h-3.5" />
                {loading ? (nominationId ? uiText('Đang cập nhật...', 'Updating...', '更新中...') : uiText('Đang lưu...', 'Saving...', '保存中...')) : (nominationId ? uiText('Cập nhật đơn tiến cử', 'Update nomination', '推薦を更新') : uiText('Xác nhận và tạo đơn tiến cử', 'Confirm and create nomination', '確認して推薦を作成'))}
              </button>
            </div>
          </div>

          {selectedJob && (
            <div className="rounded-lg p-3 border" style={{ backgroundColor: 'white', borderColor: '#e5e7eb' }}>
              <div className="flex items-center gap-2 mb-2 pb-2 border-b" style={{ borderColor: '#e5e7eb' }}>
                <Briefcase className="w-3.5 h-3.5" style={{ color: '#2563eb' }} />
                <h2 className="text-xs font-bold" style={{ color: '#111827' }}>{uiText('Thông tin công việc', 'Job information', '求人情報')}</h2>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-semibold mb-0.5" style={{ color: '#6b7280' }}>{uiText('Tiêu đề', 'Title', 'タイトル')}</label>
                  <p className="text-xs font-medium" style={{ color: '#111827' }}>{selectedJob.title}</p>
                </div>
                {selectedJob.company && (
                  <div>
                    <label className="block text-[10px] font-semibold mb-0.5" style={{ color: '#6b7280' }}>{uiText('Công ty', 'Company', '会社')}</label>
                    <p className="text-xs" style={{ color: '#111827' }}>{selectedJob.company.name}</p>
                  </div>
                )}
                {selectedJob.recruitingCompany?.companyName && (
                  <div>
                    <label className="block text-[10px] font-semibold mb-0.5" style={{ color: '#6b7280' }}>{uiText('Công ty tuyển dụng', 'Recruiting company', '採用企業')}</label>
                    <p className="text-xs" style={{ color: '#111827' }}>{selectedJob.recruitingCompany.companyName}</p>
                  </div>
                )}
                {selectedJob.workLocation && (
                  <div>
                    <label className="block text-[10px] font-semibold mb-0.5" style={{ color: '#6b7280' }}>{uiText('Địa điểm', 'Location', '勤務地')}</label>
                    <p className="text-xs flex items-center gap-1" style={{ color: '#111827' }}>
                      <MapPin className="w-3 h-3" style={{ color: '#9ca3af' }} />
                      {selectedJob.workLocation}
                    </p>
                  </div>
                )}
                {selectedJob.estimatedSalary && (
                  <div>
                    <label className="block text-[10px] font-semibold mb-0.5" style={{ color: '#6b7280' }}>{uiText('Lương ước tính', 'Estimated salary', '想定給与')}</label>
                    <p className="text-xs flex items-center gap-1" style={{ color: '#111827' }}>
                      <DollarSign className="w-3 h-3" style={{ color: '#9ca3af' }} />
                      {selectedJob.estimatedSalary}
                    </p>
                  </div>
                )}
                {selectedJob.category && (
                  <div>
                    <label className="block text-[10px] font-semibold mb-0.5" style={{ color: '#6b7280' }}>{uiText('Danh mục', 'Category', 'カテゴリ')}</label>
                    <p className="text-xs" style={{ color: '#111827' }}>{selectedJob.category.name}</p>
                  </div>
                )}
              </div>
            </div>
          )}

        {/* Candidate Information */}
        {selectedCandidate && candidateTab === 'existing' && (
          <div className="rounded-lg p-6 border" style={{ backgroundColor: 'white', borderColor: '#e5e7eb' }}>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <User className="w-6 h-6" style={{ color: '#2563eb' }} />
                <h2 className="text-lg font-bold" style={{ color: '#111827' }}>{uiText('Thông tin ứng viên', 'Candidate information', '候補者情報')}</h2>
              </div>
              {!editingCV ? (
                <button
                  onClick={() => setEditingCV(true)}
                  onMouseEnter={() => setHoveredEditCVButton(true)}
                  onMouseLeave={() => setHoveredEditCVButton(false)}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5"
                  style={{
                    backgroundColor: hoveredEditCVButton ? '#1d4ed8' : '#2563eb',
                    color: 'white'
                  }}
                >
                  <Edit className="w-3.5 h-3.5" />
                  {uiText('Sửa nhanh', 'Quick edit', 'クイック編集')}
                </button>
              ) : (
                <div className="flex gap-2">
                  <button
                    onClick={() => {
                      setEditingCV(false);
                      // Reset to original data
                      setCvEditData({
                        name: selectedCandidate.name || selectedCandidate.fullName || '',
                        furigana: selectedCandidate.furigana || '',
                        email: selectedCandidate.email || '',
                        phone: selectedCandidate.phone || '',
                        birthDate: selectedCandidate.birthDate || '',
                        age: selectedCandidate.age || selectedCandidate.ages || '',
                        gender: selectedCandidate.gender?.toString() || '',
                        addressCurrent: selectedCandidate.addressCurrent || selectedCandidate.address || '',
                        currentIncome: selectedCandidate.currentIncome || selectedCandidate.currentSalary || '',
                        desiredIncome: selectedCandidate.desiredIncome || selectedCandidate.desiredSalary || '',
                        desiredWorkLocation: selectedCandidate.desiredWorkLocation || selectedCandidate.desiredLocation || '',
                        nyushaTime: selectedCandidate.nyushaTime || '',
                        strengths: selectedCandidate.strengths || '',
                        motivation: selectedCandidate.motivation || '',
                      });
                    }}
                    onMouseEnter={() => setHoveredCancelCVButton(true)}
                    onMouseLeave={() => setHoveredCancelCVButton(false)}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5"
                    style={{
                      backgroundColor: hoveredCancelCVButton ? '#e5e7eb' : '#f3f4f6',
                      color: '#374151'
                    }}
                  >
                    <X className="w-3.5 h-3.5" />
                    {uiText('Hủy', 'Cancel', 'キャンセル')}
                  </button>
                  <button
                    onClick={handleSaveCVEdit}
                    disabled={savingCV}
                    onMouseEnter={() => !savingCV && setHoveredSaveCVButton(true)}
                    onMouseLeave={() => setHoveredSaveCVButton(false)}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5"
                    style={{
                      backgroundColor: savingCV
                        ? '#86efac'
                        : (hoveredSaveCVButton ? '#15803d' : '#16a34a'),
                      color: 'white',
                      opacity: savingCV ? 0.5 : 1,
                      cursor: savingCV ? 'not-allowed' : 'pointer'
                    }}
                  >
                    <Save className="w-3.5 h-3.5" />
                    {savingCV ? uiText('Đang lưu...', 'Saving...', '保存中...') : uiText('Lưu', 'Save', '保存')}
                  </button>
                </div>
              )}
            </div>

            {editingCV ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: '#111827' }}>{uiText('Họ tên (Kanji) *', 'Full name (Kanji) *', '氏名（漢字）*')}</label>
                  <input
                    type="text"
                    value={cvEditData.name}
                    onChange={(e) => setCvEditData({ ...cvEditData, name: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg text-sm"
                    style={{
                      borderColor: '#d1d5db',
                      outline: 'none'
                    }}
                    onFocus={(e) => {
                      e.target.style.borderColor = '#2563eb';
                      e.target.style.boxShadow = '0 0 0 2px rgba(37, 99, 235, 0.5)';
                    }}
                    onBlur={(e) => {
                      e.target.style.borderColor = '#d1d5db';
                      e.target.style.boxShadow = 'none';
                    }}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: '#111827' }}>{uiText('Họ tên (Kana)', 'Full name (Kana)', '氏名（ふりがな）')}</label>
                  <input
                    type="text"
                    value={cvEditData.furigana}
                    onChange={(e) => setCvEditData({ ...cvEditData, furigana: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg text-sm"
                    style={{
                      borderColor: '#d1d5db',
                      outline: 'none'
                    }}
                    onFocus={(e) => {
                      e.target.style.borderColor = '#2563eb';
                      e.target.style.boxShadow = '0 0 0 2px rgba(37, 99, 235, 0.5)';
                    }}
                    onBlur={(e) => {
                      e.target.style.borderColor = '#d1d5db';
                      e.target.style.boxShadow = 'none';
                    }}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: '#111827' }}>Email</label>
                  <input
                    type="email"
                    value={cvEditData.email}
                    onChange={(e) => setCvEditData({ ...cvEditData, email: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg text-sm"
                    style={{
                      borderColor: '#d1d5db',
                      outline: 'none'
                    }}
                    onFocus={(e) => {
                      e.target.style.borderColor = '#2563eb';
                      e.target.style.boxShadow = '0 0 0 2px rgba(37, 99, 235, 0.5)';
                    }}
                    onBlur={(e) => {
                      e.target.style.borderColor = '#d1d5db';
                      e.target.style.boxShadow = 'none';
                    }}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: '#111827' }}>{uiText('Số điện thoại', 'Phone number', '電話番号')}</label>
                  <input
                    type="tel"
                    value={cvEditData.phone}
                    onChange={(e) => setCvEditData({ ...cvEditData, phone: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg text-sm"
                    style={{
                      borderColor: '#d1d5db',
                      outline: 'none'
                    }}
                    onFocus={(e) => {
                      e.target.style.borderColor = '#2563eb';
                      e.target.style.boxShadow = '0 0 0 2px rgba(37, 99, 235, 0.5)';
                    }}
                    onBlur={(e) => {
                      e.target.style.borderColor = '#d1d5db';
                      e.target.style.boxShadow = 'none';
                    }}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: '#111827' }}>{uiText('Ngày sinh', 'Date of birth', '生年月日')}</label>
                  <input
                    type="date"
                    value={cvEditData.birthDate}
                    onChange={(e) => setCvEditData({ ...cvEditData, birthDate: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg text-sm"
                    style={{
                      borderColor: '#d1d5db',
                      outline: 'none'
                    }}
                    onFocus={(e) => {
                      e.target.style.borderColor = '#2563eb';
                      e.target.style.boxShadow = '0 0 0 2px rgba(37, 99, 235, 0.5)';
                    }}
                    onBlur={(e) => {
                      e.target.style.borderColor = '#d1d5db';
                      e.target.style.boxShadow = 'none';
                    }}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: '#111827' }}>{uiText('Tuổi', 'Age', '年齢')}</label>
                  <input
                    type="number"
                    value={cvEditData.age}
                    onChange={(e) => setCvEditData({ ...cvEditData, age: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg text-sm"
                    style={{
                      borderColor: '#d1d5db',
                      outline: 'none'
                    }}
                    onFocus={(e) => {
                      e.target.style.borderColor = '#2563eb';
                      e.target.style.boxShadow = '0 0 0 2px rgba(37, 99, 235, 0.5)';
                    }}
                    onBlur={(e) => {
                      e.target.style.borderColor = '#d1d5db';
                      e.target.style.boxShadow = 'none';
                    }}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: '#111827' }}>{uiText('Giới tính *', 'Gender *', '性別 *')}</label>
                  <select
                    value={cvEditData.gender}
                    onChange={(e) => setCvEditData({ ...cvEditData, gender: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg text-sm"
                    style={{
                      borderColor: '#d1d5db',
                      outline: 'none'
                    }}
                    onFocus={(e) => {
                      e.target.style.borderColor = '#2563eb';
                      e.target.style.boxShadow = '0 0 0 2px rgba(37, 99, 235, 0.5)';
                    }}
                    onBlur={(e) => {
                      e.target.style.borderColor = '#d1d5db';
                      e.target.style.boxShadow = 'none';
                    }}
                  >
                    <option value="">{uiText('Chọn', 'Select', '選択')}</option>
                    <option value="1">Nam</option>
                    <option value="2">{uiText('Nữ', 'Female', '女性')}</option>
                  </select>
                </div>
                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold mb-1" style={{ color: '#111827' }}>{uiText('Địa chỉ', 'Address', '住所')}</label>
                  <input
                    type="text"
                    value={cvEditData.addressCurrent}
                    onChange={(e) => setCvEditData({ ...cvEditData, addressCurrent: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg text-sm"
                    style={{
                      borderColor: '#d1d5db',
                      outline: 'none'
                    }}
                    onFocus={(e) => {
                      e.target.style.borderColor = '#2563eb';
                      e.target.style.boxShadow = '0 0 0 2px rgba(37, 99, 235, 0.5)';
                    }}
                    onBlur={(e) => {
                      e.target.style.borderColor = '#d1d5db';
                      e.target.style.boxShadow = 'none';
                    }}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: '#111827' }}>{uiText('Lương hiện tại', 'Current salary', '現在の年収')}</label>
                  <input
                    type="text"
                    value={cvEditData.currentIncome}
                    onChange={(e) => setCvEditData({ ...cvEditData, currentIncome: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg text-sm"
                    style={{
                      borderColor: '#d1d5db',
                      outline: 'none'
                    }}
                    onFocus={(e) => {
                      e.target.style.borderColor = '#2563eb';
                      e.target.style.boxShadow = '0 0 0 2px rgba(37, 99, 235, 0.5)';
                    }}
                    onBlur={(e) => {
                      e.target.style.borderColor = '#d1d5db';
                      e.target.style.boxShadow = 'none';
                    }}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: '#111827' }}>{uiText('Lương mong muốn', 'Desired salary', '希望年収')}</label>
                  <input
                    type="text"
                    value={cvEditData.desiredIncome}
                    onChange={(e) => setCvEditData({ ...cvEditData, desiredIncome: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg text-sm"
                    style={{
                      borderColor: '#d1d5db',
                      outline: 'none'
                    }}
                    onFocus={(e) => {
                      e.target.style.borderColor = '#2563eb';
                      e.target.style.boxShadow = '0 0 0 2px rgba(37, 99, 235, 0.5)';
                    }}
                    onBlur={(e) => {
                      e.target.style.borderColor = '#d1d5db';
                      e.target.style.boxShadow = 'none';
                    }}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: '#111827' }}>{uiText('Địa điểm mong muốn', 'Desired location', '希望勤務地')}</label>
                  <input
                    type="text"
                    value={cvEditData.desiredWorkLocation}
                    onChange={(e) => setCvEditData({ ...cvEditData, desiredWorkLocation: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg text-sm"
                    style={{
                      borderColor: '#d1d5db',
                      outline: 'none'
                    }}
                    onFocus={(e) => {
                      e.target.style.borderColor = '#2563eb';
                      e.target.style.boxShadow = '0 0 0 2px rgba(37, 99, 235, 0.5)';
                    }}
                    onBlur={(e) => {
                      e.target.style.borderColor = '#d1d5db';
                      e.target.style.boxShadow = 'none';
                    }}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: '#111827' }}>{uiText('Thời gian nhập công ty', 'Joining time', '入社時期')}</label>
                  <input
                    type="text"
                    value={cvEditData.nyushaTime}
                    onChange={(e) => setCvEditData({ ...cvEditData, nyushaTime: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg text-sm"
                    style={{
                      borderColor: '#d1d5db',
                      outline: 'none'
                    }}
                    onFocus={(e) => {
                      e.target.style.borderColor = '#2563eb';
                      e.target.style.boxShadow = '0 0 0 2px rgba(37, 99, 235, 0.5)';
                    }}
                    onBlur={(e) => {
                      e.target.style.borderColor = '#d1d5db';
                      e.target.style.boxShadow = 'none';
                    }}
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold mb-1" style={{ color: '#111827' }}>{uiText('Điểm mạnh', 'Strengths', '強み')}</label>
                  <textarea
                    value={cvEditData.strengths}
                    onChange={(e) => setCvEditData({ ...cvEditData, strengths: e.target.value })}
                    rows="3"
                    className="w-full px-3 py-2 border rounded-lg text-sm"
                    style={{
                      borderColor: '#d1d5db',
                      outline: 'none'
                    }}
                    onFocus={(e) => {
                      e.target.style.borderColor = '#2563eb';
                      e.target.style.boxShadow = '0 0 0 2px rgba(37, 99, 235, 0.5)';
                    }}
                    onBlur={(e) => {
                      e.target.style.borderColor = '#d1d5db';
                      e.target.style.boxShadow = 'none';
                    }}
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold mb-1" style={{ color: '#111827' }}>{uiText('Động lực', 'Motivation', '志望動機')}</label>
                  <textarea
                    value={cvEditData.motivation}
                    onChange={(e) => setCvEditData({ ...cvEditData, motivation: e.target.value })}
                    rows="3"
                    className="w-full px-3 py-2 border rounded-lg text-sm"
                    style={{
                      borderColor: '#d1d5db',
                      outline: 'none'
                    }}
                    onFocus={(e) => {
                      e.target.style.borderColor = '#2563eb';
                      e.target.style.boxShadow = '0 0 0 2px rgba(37, 99, 235, 0.5)';
                    }}
                    onBlur={(e) => {
                      e.target.style.borderColor = '#d1d5db';
                      e.target.style.boxShadow = 'none';
                    }}
                  />
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: '#6b7280' }}>{uiText('Mã CV', 'CV code', 'CVコード')}</label>
                  <p className="text-sm font-medium" style={{ color: '#111827' }}>{selectedCandidate.code || '—'}</p>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: '#6b7280' }}>{uiText('Họ tên (Kanji)', 'Full name (Kanji)', '氏名（漢字）')}</label>
                  <p className="text-sm" style={{ color: '#111827' }}>{cvEditData.name || selectedCandidate.name || selectedCandidate.fullName || '—'}</p>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: '#6b7280' }}>{uiText('Họ tên (Kana)', 'Full name (Kana)', '氏名（ふりがな）')}</label>
                  <p className="text-sm" style={{ color: '#111827' }}>{cvEditData.furigana || selectedCandidate.furigana || '—'}</p>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: '#6b7280' }}>Email</label>
                  <p className="text-sm flex items-center gap-1" style={{ color: '#111827' }}>
                    <Mail className="w-3.5 h-3.5" style={{ color: '#9ca3af' }} />
                    {cvEditData.email || selectedCandidate.email || '—'}
                  </p>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: '#6b7280' }}>{uiText('Số điện thoại', 'Phone number', '電話番号')}</label>
                  <p className="text-sm flex items-center gap-1" style={{ color: '#111827' }}>
                    <Phone className="w-3.5 h-3.5" style={{ color: '#9ca3af' }} />
                    {cvEditData.phone || selectedCandidate.phone || '—'}
                  </p>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: '#6b7280' }}>{uiText('Ngày sinh', 'Date of birth', '生年月日')}</label>
                  <p className="text-sm flex items-center gap-1" style={{ color: '#111827' }}>
                    <Calendar className="w-3.5 h-3.5" style={{ color: '#9ca3af' }} />
                    {formatDate(cvEditData.birthDate || selectedCandidate.birthDate)}
                  </p>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: '#6b7280' }}>{uiText('Tuổi', 'Age', '年齢')}</label>
                  <p className="text-sm" style={{ color: '#111827' }}>{cvEditData.age || selectedCandidate.age || selectedCandidate.ages || '—'}</p>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1" style={{ color: '#6b7280' }}>{uiText('Giới tính', 'Gender', '性別')}</label>
                  <p className="text-sm" style={{ color: '#111827' }}>{formatGender(cvEditData.gender || selectedCandidate.gender)}</p>
                </div>
                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold mb-1" style={{ color: '#6b7280' }}>{uiText('Địa chỉ', 'Address', '住所')}</label>
                  <p className="text-sm" style={{ color: '#111827' }}>{cvEditData.addressCurrent || selectedCandidate.addressCurrent || selectedCandidate.address || '—'}</p>
                </div>
                {cvEditData.currentIncome || selectedCandidate.currentIncome || selectedCandidate.currentSalary ? (
                  <div>
                    <label className="block text-xs font-semibold mb-1" style={{ color: '#6b7280' }}>{uiText('Lương hiện tại', 'Current salary', '現在の年収')}</label>
                    <p className="text-sm" style={{ color: '#111827' }}>{cvEditData.currentIncome || selectedCandidate.currentIncome || selectedCandidate.currentSalary}</p>
                  </div>
                ) : null}
                {cvEditData.desiredIncome || selectedCandidate.desiredIncome || selectedCandidate.desiredSalary ? (
                  <div>
                    <label className="block text-xs font-semibold mb-1" style={{ color: '#6b7280' }}>{uiText('Lương mong muốn', 'Desired salary', '希望年収')}</label>
                    <p className="text-sm" style={{ color: '#111827' }}>{cvEditData.desiredIncome || selectedCandidate.desiredIncome || selectedCandidate.desiredSalary}</p>
                  </div>
                ) : null}
                {cvEditData.desiredWorkLocation || selectedCandidate.desiredWorkLocation || selectedCandidate.desiredLocation ? (
                  <div>
                    <label className="block text-xs font-semibold mb-1" style={{ color: '#6b7280' }}>{uiText('Địa điểm mong muốn', 'Desired location', '希望勤務地')}</label>
                    <p className="text-sm" style={{ color: '#111827' }}>{cvEditData.desiredWorkLocation || selectedCandidate.desiredWorkLocation || selectedCandidate.desiredLocation}</p>
                  </div>
                ) : null}
                {cvEditData.nyushaTime || selectedCandidate.nyushaTime ? (
                  <div>
                    <label className="block text-xs font-semibold mb-1" style={{ color: '#6b7280' }}>{uiText('Thời gian nhập công ty', 'Joining time', '入社時期')}</label>
                    <p className="text-sm" style={{ color: '#111827' }}>{cvEditData.nyushaTime || selectedCandidate.nyushaTime}</p>
                  </div>
                ) : null}
                {cvEditData.strengths || selectedCandidate.strengths ? (
                  <div className="md:col-span-2">
                    <label className="block text-xs font-semibold mb-1" style={{ color: '#6b7280' }}>{uiText('Điểm mạnh', 'Strengths', '強み')}</label>
                    <p className="text-sm whitespace-pre-wrap" style={{ color: '#111827' }}>{cvEditData.strengths || selectedCandidate.strengths}</p>
                  </div>
                ) : null}
                {cvEditData.motivation || selectedCandidate.motivation ? (
                  <div className="md:col-span-2">
                    <label className="block text-xs font-semibold mb-1" style={{ color: '#6b7280' }}>{uiText('Động lực', 'Motivation', '志望動機')}</label>
                    <p className="text-sm whitespace-pre-wrap" style={{ color: '#111827' }}>{cvEditData.motivation || selectedCandidate.motivation}</p>
                  </div>
                ) : null}
              </div>
            )}
          </div>
        )}

        {/* Chọn folder CV dùng để tiến cử */}
        {selectedCandidate && (
          <div className="rounded-lg p-6 border" style={{ backgroundColor: 'white', borderColor: '#e5e7eb' }}>
            <div className="flex items-center gap-2 mb-2">
              <Folder className="w-4 h-4" style={{ color: '#f59e0b' }} />
              <span className="text-sm font-semibold" style={{ color: '#374151' }}>{uiText('Chọn folder CV dùng để tiến cử', 'Select the CV folder to use for nomination', '推薦に使用するCVフォルダを選択')}</span>
            </div>
            {cvFoldersLoading && (
              <p className="text-xs mb-2" style={{ color: '#6b7280' }}>{uiText('Đang tải danh sách folder...', 'Loading folder list...', 'フォルダ一覧を読み込み中...')}</p>
            )}
            {!cvFoldersLoading && folderOptions.length === 0 && (
              <p className="text-xs mb-2" style={{ color: '#6b7280' }}>{uiText('Không tìm thấy folder CV trong hồ sơ này. Sẽ dùng CV hiện tại.', 'No CV folder found in this profile. The current CV will be used.', 'このプロフィールにCVフォルダが見つかりません。現在のCVを使用します。')}</p>
            )}
            {!cvFoldersLoading && folderOptions.length > 0 && (
              <div className="space-y-2 max-h-48 overflow-y-auto rounded-lg border p-2" style={{ borderColor: '#e5e7eb', backgroundColor: '#f9fafb' }}>
                {folderOptions.map((opt) => (
                  <button
                    key={opt.path}
                    type="button"
                    onClick={() => setSelectedCvFolderPath(opt.path)}
                    className="w-full text-left px-3 py-2 rounded-lg flex items-center gap-2 text-sm transition-colors"
                    style={{
                      backgroundColor: selectedCvFolderPath === opt.path ? '#dbeafe' : 'transparent',
                      color: selectedCvFolderPath === opt.path ? '#1d4ed8' : '#374151',
                      border: selectedCvFolderPath === opt.path ? '1px solid #93c5fd' : '1px solid transparent'
                    }}
                  >
                    <Folder className="w-4 h-4 shrink-0" style={{ color: '#f59e0b' }} />
                    <span className="truncate flex-1">{opt.label}</span>
                    <span
                      onClick={(e) => handlePreviewFolder(opt, e)}
                      className="text-xs underline"
                      style={{ color: selectedCvFolderPath === opt.path ? '#1d4ed8' : '#2563eb' }}
                    >
                      Xem
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {previewUrl && previewOption && (
          <div className="mt-3">
            <CvFilePreview
              viewUrl={previewUrl}
              filePath="cv.pdf"
              title={previewOption.label}
              onDownload={previewUrl ? () => window.open(previewUrl, '_blank') : undefined}
              cvStorageId={selectedCandidate?.id}
              fileType={previewOption.kind === 'original' ? 'cvOriginalPath' : 'curriculumVitae'}
            />
          </div>
        )}

        {/* New Candidate Preview (if creating new candidate) */}
        {candidateTab === 'new' && (
          <div className="rounded-lg p-6 border" style={{ backgroundColor: 'white', borderColor: '#e5e7eb' }}>
            <div className="flex items-center gap-3 mb-4">
              <User className="w-6 h-6" style={{ color: '#2563eb' }} />
              <h2 className="text-lg font-bold" style={{ color: '#111827' }}>{uiText('Thông tin ứng viên mới', 'New candidate information', '新規候補者情報')}</h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: '#6b7280' }}>{uiText('Họ tên (Kanji)', 'Full name (Kanji)', '氏名（漢字）')}</label>
                <p className="text-sm" style={{ color: '#111827' }}>{newCandidateData.nameKanji || '—'}</p>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: '#6b7280' }}>Email</label>
                <p className="text-sm" style={{ color: '#111827' }}>{newCandidateData.email || '—'}</p>
              </div>
            </div>
          </div>
        )}
        </div>
      </div>
    );
  }

  // Form Step
  return (
    <div className="h-full flex flex-col overflow-hidden">
      <div className="flex-1 overflow-y-auto min-h-0 px-2 sm:px-3 py-1.5 space-y-3">
        <div className="rounded-lg p-3 border flex items-center justify-between flex-shrink-0" style={{ backgroundColor: 'white', borderColor: '#e5e7eb' }}>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => navigate(nominationId ? `/admin/nominations/${nominationId}` : '/admin/nominations')}
              onMouseEnter={() => setHoveredBackButton(true)}
              onMouseLeave={() => setHoveredBackButton(false)}
              className="p-1.5 rounded-lg transition-colors"
              style={{ backgroundColor: hoveredBackButton ? '#f3f4f6' : 'transparent' }}
            >
              <ArrowLeft className="w-4 h-4" style={{ color: '#4b5563' }} />
            </button>
            <div>
              <h1 className="text-base font-bold" style={{ color: '#111827' }}>{nominationId ? uiText('Chỉnh sửa đơn tiến cử', 'Edit nomination', '推薦を編集') : uiText('Tạo đơn tiến cử', 'Create nomination', '推薦を作成')}</h1>
              <p className="text-[10px] sm:text-xs mt-0.5" style={{ color: '#6b7280' }}>{nominationId ? uiText('Cập nhật thông tin đơn tiến cử', 'Update nomination information', '推薦情報を更新') : uiText('Thêm đơn tiến cử ứng viên vào job mới', 'Add a candidate nomination to a new job', '新しい求人に候補者の推薦を追加')}</p>
            </div>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleCancel}
              onMouseEnter={() => setHoveredCancelButton(true)}
              onMouseLeave={() => setHoveredCancelButton(false)}
              className="px-3 py-1.5 rounded-full text-[11px] sm:text-xs font-semibold transition-colors flex items-center gap-1.5"
              style={{ backgroundColor: hoveredCancelButton ? '#e5e7eb' : '#f3f4f6', color: '#374151' }}
            >
              <X className="w-3.5 h-3.5" />
              {uiText('Hủy', 'Cancel', 'キャンセル')}
            </button>
            {step === 'form' ? (
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  handleGoToConfirm();
                }}
                disabled={loading}
                onMouseEnter={() => !loading && setHoveredConfirmButton(true)}
                onMouseLeave={() => setHoveredConfirmButton(false)}
                className="px-3 py-1.5 rounded-full text-[11px] sm:text-xs font-semibold transition-colors flex items-center gap-1.5"
                style={{
                  backgroundColor: loading ? '#93c5fd' : (hoveredConfirmButton ? '#1d4ed8' : '#2563eb'),
                  color: 'white',
                  opacity: loading ? 0.5 : 1,
                  cursor: loading ? 'not-allowed' : 'pointer'
                }}
              >
                <ChevronRight className="w-3.5 h-3.5" />
                {uiText('Xác nhận tiến cử', 'Confirm nomination', '推薦を確定')}
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSubmit}
                disabled={loading || editingCV}
                onMouseEnter={() => !loading && !editingCV && setHoveredSaveButton(true)}
                onMouseLeave={() => setHoveredSaveButton(false)}
                className="px-3 py-1.5 rounded-full text-[11px] sm:text-xs font-semibold transition-colors flex items-center gap-1.5"
                style={{
                  backgroundColor: loading || editingCV ? '#86efac' : (hoveredSaveButton ? '#15803d' : '#16a34a'),
                  color: 'white',
                  opacity: loading || editingCV ? 0.5 : 1,
                  cursor: loading || editingCV ? 'not-allowed' : 'pointer'
                }}
              >
                <Save className="w-3.5 h-3.5" />
                {loading ? (nominationId ? uiText('Đang cập nhật...', 'Updating...', '更新中...') : uiText('Đang lưu...', 'Saving...', '保存中...')) : (nominationId ? uiText('Cập nhật đơn tiến cử', 'Update nomination', '推薦を更新') : uiText('Xác nhận và tạo đơn tiến cử', 'Confirm and create nomination', '確認して推薦を作成'))}
              </button>
            )}
          </div>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          <div className="space-y-3">
            <div className="rounded-lg p-3 border" style={{ backgroundColor: 'white', borderColor: '#e5e7eb' }}>
              <div className="flex items-center justify-between mb-2 pb-2 border-b" style={{ borderColor: '#e5e7eb' }}>
                <h2 className="text-xs font-bold flex items-center gap-1.5" style={{ color: '#111827' }}>
                  <User className="w-3.5 h-3.5" style={{ color: '#2563eb' }} />
                  {uiText('Ứng viên', 'Candidate', '候補者')} <span className="text-red-500">*</span>
                </h2>
                {formData.candidateId && (
                  <button
                    type="button"
                    onClick={() => navigate(`/admin/candidates/${formData.candidateId}/edit`)}
                    className="text-[10px] sm:text-xs flex items-center gap-1 px-2 py-1 rounded-full border"
                    style={{ borderColor: '#d1d5db', color: '#2563eb' }}
                  >
                    <Edit className="w-3 h-3" />
                    {uiText('Chỉnh sửa hồ sơ', 'Edit profile', 'プロフィールを編集')}
                  </button>
                )}
              </div>
            
            {/* Tabs – không cho đổi loại ứng viên khi đang sửa đơn */}
            {!isEditMode && (
              <div className="flex border-b mb-3" style={{ borderColor: '#e5e7eb' }}>
                <button
                  type="button"
                  onClick={() => {
                    setCandidateTab('existing');
                    setFormData(prev => ({ ...prev, candidateId: null, candidateName: '', name: '', email: '', phone: '', birthDate: '', gender: '' }));
                  }}
                  onMouseEnter={() => candidateTab !== 'existing' && setHoveredTabExisting(true)}
                  onMouseLeave={() => setHoveredTabExisting(false)}
                  className="flex-1 px-3 py-2 text-xs font-medium transition-colors"
                  style={{
                    backgroundColor: candidateTab === 'existing' ? '#eff6ff' : (hoveredTabExisting ? '#f9fafb' : 'transparent'),
                    color: candidateTab === 'existing' ? '#1d4ed8' : (hoveredTabExisting ? '#111827' : '#4b5563'),
                    borderBottom: candidateTab === 'existing' ? '2px solid #1d4ed8' : '2px solid transparent'
                  }}
                >
                  {uiText('Chọn ứng viên có sẵn', 'Select existing candidate', '既存の候補者を選択')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCandidateTab('new');
                    setFormData(prev => ({ ...prev, candidateId: null, candidateName: '', name: '', email: '', phone: '', birthDate: '', gender: '' }));
                  }}
                  onMouseEnter={() => candidateTab !== 'new' && setHoveredTabNew(true)}
                  onMouseLeave={() => setHoveredTabNew(false)}
                  className="flex-1 px-3 py-2 text-xs font-medium transition-colors"
                  style={{
                    backgroundColor: candidateTab === 'new' ? '#eff6ff' : (hoveredTabNew ? '#f9fafb' : 'transparent'),
                    color: candidateTab === 'new' ? '#1d4ed8' : (hoveredTabNew ? '#111827' : '#4b5563'),
                    borderBottom: candidateTab === 'new' ? '2px solid #1d4ed8' : '2px solid transparent'
                  }}
                >
                  {uiText('Tạo ứng viên mới', 'Create new candidate', '新規候補者を作成')}
                </button>
              </div>
            )}

            {(candidateTab === 'existing' || isEditMode) ? (
              <div className="space-y-3">
                {!isEditMode && (
                  <div>
                    <label className="block text-[10px] sm:text-xs font-semibold mb-1" style={{ color: '#111827' }}>
                      {uiText('Cộng tác viên', 'Collaborator', '協力者')}
                      <span className="text-[10px] font-normal ml-1" style={{ color: '#6b7280' }}>
                        {uiText('(tùy chọn — lọc ứng viên theo CTV)', '(optional — filter candidates by collaborator)', '（任意 — 協力者で候補者を絞り込み）')}
                      </span>
                    </label>
                    <div className="relative" ref={collaboratorDropdownRef}>
                      <div className="flex items-center px-3 py-1.5 rounded-full bg-white text-[12px] sm:text-xs min-w-0 border" style={{ borderColor: '#e5e7eb' }}>
                        <Users className="w-3.5 h-3.5 mr-2 flex-shrink-0" style={{ color: '#9ca3af' }} />
                        <input
                          type="text"
                          placeholder={uiText('Nhập tên hoặc mã CTV...', 'Enter collaborator name or code...', '協力者名またはコードを入力...')}
                          value={collaboratorSearch}
                          onChange={(e) => {
                            const value = e.target.value;
                            setCollaboratorSearch(value);
                            setShowCollaboratorDropdown(true);
                            if (formData.collaboratorId) {
                              setFormData(prev => ({
                                ...prev,
                                collaboratorId: '',
                                collaboratorName: '',
                                candidateId: '',
                                candidateName: '',
                                name: '',
                                email: '',
                                phone: '',
                                birthDate: '',
                                gender: '',
                              }));
                              setSelectedCandidate(null);
                            }
                          }}
                          onFocus={() => setShowCollaboratorDropdown(true)}
                          className="flex-1 bg-transparent outline-none min-w-0 text-[12px] sm:text-xs"
                        />
                        {formData.collaboratorId && (
                          <button
                            type="button"
                            onClick={handleCollaboratorClear}
                            className="ml-1 p-0.5"
                            style={{ color: '#9ca3af' }}
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                      {showCollaboratorDropdown && (
                        <div className="absolute z-30 w-full mt-2 rounded-xl border p-3 max-h-48 overflow-y-auto text-[11px] sm:text-xs" style={{ backgroundColor: 'white', borderColor: '#e5e7eb' }}>
                          {collaboratorsLoading ? (
                            <div className="px-2 py-2" style={{ color: '#6b7280' }}>{uiText('Đang tải...', 'Loading...', '読み込み中...')}</div>
                          ) : collaborators.length === 0 ? (
                            <div className="px-2 py-2" style={{ color: '#6b7280' }}>
                              {collaboratorSearch.trim() ? uiText('Không tìm thấy CTV', 'No collaborators found', '協力者が見つかりません') : uiText('Chưa có CTV', 'No collaborators yet', '協力者はまだいません')}
                            </div>
                          ) : (
                            <>
                              {collaborators.map((collaborator, index) => (
                                <button
                                  key={collaborator.id}
                                  type="button"
                                  onClick={() => handleCollaboratorSelect(collaborator)}
                                  onMouseEnter={() => setHoveredCollaboratorDropdownItemIndex(index)}
                                  onMouseLeave={() => setHoveredCollaboratorDropdownItemIndex(null)}
                                  className="w-full px-2 py-1.5 text-left rounded-lg"
                                  style={{
                                    backgroundColor: hoveredCollaboratorDropdownItemIndex === index ? '#f3f4f6' : 'transparent'
                                  }}
                                >
                                  <div className="font-medium" style={{ color: '#111827' }}>{collaborator.name}</div>
                                  <div style={{ color: '#6b7280' }}>{collaborator.code || collaborator.id} • {collaborator.email}</div>
                                </button>
                              ))}
                              <div ref={collaboratorDropdownLoadMoreRef} className="h-6 flex items-center justify-center" style={{ color: '#9ca3af' }}>
                                {collaboratorsLoadingMore ? uiText('Đang tải thêm...', 'Loading more...', 'さらに読み込み中...') : collaboratorHasMore ? '' : null}
                              </div>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                    {formData.collaboratorId && (
                      <div className="mt-2 p-2 border rounded-lg" style={{ backgroundColor: '#f9fafb', borderColor: '#e5e7eb' }}>
                        <div className="text-xs font-medium" style={{ color: '#374151' }}>{uiText('Đã chọn CTV:', 'Selected collaborator:', '選択した協力者:')} {formData.collaboratorName}</div>
                      </div>
                    )}
                  </div>
                )}
                {formData.collaboratorId && candidates.length === 0 && !candidatesLoading && (
                  <div className="p-3 border rounded-lg mb-3" style={{ backgroundColor: '#eff6ff', borderColor: '#bfdbfe' }}>
                    <p className="text-xs" style={{ color: '#1e40af' }}>
                      {uiText('CTV này chưa có ứng viên nào. Bạn có thể tạo ứng viên mới ở tab "Tạo ứng viên mới".', 'This collaborator has no candidates yet. You can create a new candidate in the "Create new candidate" tab.', 'この協力者にはまだ候補者がいません。「新規候補者を作成」タブで作成できます。')}
                    </p>
                  </div>
                )}
                {!isEditMode && (
                  <div>
                    <label className="block text-[10px] sm:text-xs font-semibold mb-1" style={{ color: '#111827' }}>
                      {uiText('Tìm kiếm ứng viên', 'Search candidates', '候補者を検索')}
                      <span className="text-[10px] font-normal ml-1" style={{ color: '#6b7280' }}>
                        {formData.collaboratorId
                          ? `(CTV: ${formData.collaboratorName})`
                          : uiText('(toàn hệ thống)', '(entire system)', '（システム全体）')}
                        {candidatesLoading ? uiText(' — đang tải...', ' — loading...', ' — 読み込み中...') : uiText(` — ${candidates.length} kết quả`, ` — ${candidates.length} results`, ` — ${candidates.length}件`)}
                      </span>
                    </label>
                    <div className="relative" ref={candidateDropdownRef}>
                      <div className="flex items-center px-3 py-1.5 rounded-full bg-white text-[12px] sm:text-xs min-w-0 border" style={{ borderColor: '#e5e7eb' }}>
                        <Search className="w-3.5 h-3.5 mr-2 flex-shrink-0" style={{ color: '#9ca3af' }} />
                        <input
                          type="text"
                          placeholder={uiText('Nhập tên hoặc ID ứng viên...', 'Enter candidate name or ID...', '候補者名またはIDを入力...')}
                          value={candidateSearch}
                          onChange={(e) => {
                            setCandidateSearch(e.target.value);
                            setShowCandidateDropdown(true);
                          }}
                          onFocus={(e) => {
                            setShowCandidateDropdown(true);
                            e.target.style.outline = 'none';
                          }}
                          className="flex-1 bg-transparent outline-none min-w-0 text-[12px] sm:text-xs"
                        />
                      </div>
                      {showCandidateDropdown && candidatesLoading && (
                        <div className="absolute z-20 w-full mt-2 rounded-xl border p-3" style={{ backgroundColor: 'white', borderColor: '#e5e7eb' }}>
                          <p className="text-[11px] sm:text-xs" style={{ color: '#6b7280' }}>{uiText('Đang tìm ứng viên...', 'Searching candidates...', '候補者を検索中...')}</p>
                        </div>
                      )}
                      {showCandidateDropdown && !candidatesLoading && filteredCandidates.length > 0 && (
                        <div className="absolute z-20 w-full mt-2 rounded-xl border p-3 max-h-60 overflow-y-auto text-[11px] sm:text-xs" style={{ backgroundColor: 'white', borderColor: '#e5e7eb' }}>
                          {filteredCandidates.map((candidate, index) => (
                            <button
                              key={candidate.id}
                              type="button"
                              onClick={() => handleCandidateSelect(candidate)}
                              onMouseEnter={() => setHoveredCandidateDropdownItemIndex(index)}
                              onMouseLeave={() => setHoveredCandidateDropdownItemIndex(null)}
                              className="w-full px-2 py-1.5 text-left rounded-lg"
                              style={{
                                backgroundColor: hoveredCandidateDropdownItemIndex === index ? '#f3f4f6' : 'transparent'
                              }}
                            >
                              <div>
                                <div className="font-medium" style={{ color: '#111827' }}>{candidate.fullName || candidate.name}</div>
                                <div style={{ color: '#6b7280' }}>{candidate.code || candidate.id} • {candidate.email}</div>
                              </div>
                            </button>
                          ))}
                        </div>
                      )}
                      {showCandidateDropdown && !candidatesLoading && filteredCandidates.length === 0 && candidateSearch && (
                        <div className="absolute z-20 w-full mt-2 rounded-xl border p-3" style={{ backgroundColor: 'white', borderColor: '#e5e7eb' }}>
                          <p className="text-[11px] sm:text-xs" style={{ color: '#6b7280' }}>{uiText('Không tìm thấy ứng viên nào phù hợp với từ khóa', 'No candidates found matching the keyword', '次のキーワードに一致する候補者が見つかりません:')} "{candidateSearch}"</p>
                        </div>
                      )}
                      {showCandidateDropdown && !candidatesLoading && candidates.length === 0 && !candidateSearch && (
                        <div className="absolute z-20 w-full mt-2 rounded-xl border p-3" style={{ backgroundColor: 'white', borderColor: '#e5e7eb' }}>
                          <p className="text-[11px] sm:text-xs" style={{ color: '#6b7280' }}>
                            {formData.collaboratorId
                              ? uiText('CTV này chưa có ứng viên nào. Vui lòng tạo ứng viên mới hoặc bỏ lọc CTV.', 'This collaborator has no candidates yet. Please create a new candidate or clear the collaborator filter.', 'この協力者にはまだ候補者がいません。新しい候補者を作成するか、協力者フィルターを解除してください。')
                              : uiText('Chưa có ứng viên. Nhập tên hoặc mã để tìm, hoặc tạo ứng viên mới.', 'No candidates yet. Enter a name or code to search, or create a new candidate.', '候補者はまだいません。名前またはコードを入力して検索するか、新しい候補者を作成してください。')}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                )}
                {formData.candidateId && (
                  <div className="mt-2 p-2 border rounded-lg" style={{ backgroundColor: '#eff6ff', borderColor: '#bfdbfe' }}>
                    <div className="text-xs font-medium" style={{ color: '#1e3a8a' }}>{uiText('Đã chọn:', 'Selected:', '選択中:')} {formData.candidateName}</div>
                    <div className="text-[10px]" style={{ color: '#1d4ed8' }}>ID: {formData.candidateId}</div>
                  </div>
                )}
                {errors.candidateId && <p className="text-[10px] mt-1" style={{ color: '#ef4444' }}>{errors.candidateId}</p>}
                {errors.name && <p className="text-[10px] mt-1" style={{ color: '#ef4444' }}>{errors.name}</p>}
                {errors.birthDate && <p className="text-[10px] mt-1" style={{ color: '#ef4444' }}>{errors.birthDate}</p>}
                {errors.gender && <p className="text-[10px] mt-1" style={{ color: '#ef4444' }}>{errors.gender}</p>}
              </div>
            ) : (
              <div className="space-y-3 max-h-[600px] overflow-y-auto">
                {/* Personal Information */}
                <div className="space-y-3">
                  <h3 className="text-xs font-bold text-gray-900">{uiText('Thông tin cá nhân', 'Personal information', '個人情報')}</h3>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] font-semibold mb-1" style={{ color: '#111827' }}>
                        {uiText('Họ tên (Kanji)', 'Full name (Kanji)', '氏名（漢字）')} <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        name="nameKanji"
                        value={newCandidateData.nameKanji}
                        onChange={handleNewCandidateInputChange}
                        placeholder="VD: 山田 太郎"
                        className="w-full px-2 py-1.5 border rounded text-xs"
style={{
  borderColor: '#d1d5db',
  outline: 'none'
}}
onFocus={(e) => {
  e.target.style.borderColor = '#2563eb';
  e.target.style.boxShadow = '0 0 0 2px rgba(37, 99, 235, 0.5)';
}}
onBlur={(e) => {
  e.target.style.borderColor = '#d1d5db';
  e.target.style.boxShadow = 'none';
}}
                      />
                      {errors.nameKanji && <p className="text-[10px] text-red-500 mt-1">{errors.nameKanji}</p>}
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold mb-1" style={{ color: '#111827' }}>
                        {uiText('Họ tên (Kana)', 'Full name (Kana)', '氏名（ふりがな）')}
                      </label>
                      <input
                        type="text"
                        name="nameKana"
                        value={newCandidateData.nameKana}
                        onChange={handleNewCandidateInputChange}
                        placeholder="VD: やまだ たろう"
                        className="w-full px-2 py-1.5 border rounded text-xs"
style={{
  borderColor: '#d1d5db',
  outline: 'none'
}}
onFocus={(e) => {
  e.target.style.borderColor = '#2563eb';
  e.target.style.boxShadow = '0 0 0 2px rgba(37, 99, 235, 0.5)';
}}
onBlur={(e) => {
  e.target.style.borderColor = '#d1d5db';
  e.target.style.boxShadow = 'none';
}}
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="block text-[10px] font-semibold mb-1" style={{ color: '#111827' }}>
                        {uiText('Ngày sinh', 'Date of birth', '生年月日')}
                      </label>
                      <input
                        type="text"
                        name="birthDate"
                        value={newCandidateData.birthDate}
                        onChange={handleNewCandidateInputChange}
                        placeholder="1990年1月1日"
                        className="w-full px-2 py-1.5 border rounded text-xs"
style={{
  borderColor: '#d1d5db',
  outline: 'none'
}}
onFocus={(e) => {
  e.target.style.borderColor = '#2563eb';
  e.target.style.boxShadow = '0 0 0 2px rgba(37, 99, 235, 0.5)';
}}
onBlur={(e) => {
  e.target.style.borderColor = '#d1d5db';
  e.target.style.boxShadow = 'none';
}}
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold mb-1" style={{ color: '#111827' }}>
                        {uiText('Tuổi', 'Age', '年齢')}
                      </label>
                      <input
                        type="text"
                        name="age"
                        value={newCandidateData.age}
                        onChange={handleNewCandidateInputChange}
                        placeholder="30"
                        className="w-full px-2 py-1.5 border rounded text-xs"
style={{
  borderColor: '#d1d5db',
  outline: 'none'
}}
onFocus={(e) => {
  e.target.style.borderColor = '#2563eb';
  e.target.style.boxShadow = '0 0 0 2px rgba(37, 99, 235, 0.5)';
}}
onBlur={(e) => {
  e.target.style.borderColor = '#d1d5db';
  e.target.style.boxShadow = 'none';
}}
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold mb-1" style={{ color: '#111827' }}>
                        {uiText('Giới tính', 'Gender', '性別')}
                      </label>
                      <select
                        name="gender"
                        value={newCandidateData.gender}
                        onChange={handleNewCandidateInputChange}
                        className="w-full px-2 py-1.5 border rounded text-xs"
style={{
  borderColor: '#d1d5db',
  outline: 'none'
}}
onFocus={(e) => {
  e.target.style.borderColor = '#2563eb';
  e.target.style.boxShadow = '0 0 0 2px rgba(37, 99, 235, 0.5)';
}}
onBlur={(e) => {
  e.target.style.borderColor = '#d1d5db';
  e.target.style.boxShadow = 'none';
}}
                      >
                        <option value="">{uiText('Chọn', 'Select', '選択')}</option>
                        <option value="男">Nam (男)</option>
                        <option value="女">{uiText('Nữ (女)', 'Female (女)', '女性（女）')}</option>
                      </select>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] font-semibold mb-1" style={{ color: '#111827' }}>
                        Email <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="email"
                        name="email"
                        value={newCandidateData.email}
                        onChange={handleNewCandidateInputChange}
                        placeholder="email@example.com"
                        className="w-full px-2 py-1.5 border rounded text-xs"
style={{
  borderColor: '#d1d5db',
  outline: 'none'
}}
onFocus={(e) => {
  e.target.style.borderColor = '#2563eb';
  e.target.style.boxShadow = '0 0 0 2px rgba(37, 99, 235, 0.5)';
}}
onBlur={(e) => {
  e.target.style.borderColor = '#d1d5db';
  e.target.style.boxShadow = 'none';
}}
                      />
                      {errors.email && <p className="text-[10px] text-red-500 mt-1">{errors.email}</p>}
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold mb-1" style={{ color: '#111827' }}>
                        {uiText('Điện thoại', 'Phone', '電話')}
                      </label>
                      <input
                        type="tel"
                        name="phone"
                        value={newCandidateData.phone}
                        onChange={handleNewCandidateInputChange}
                        placeholder="090-1234-5678"
                        className="w-full px-2 py-1.5 border rounded text-xs"
style={{
  borderColor: '#d1d5db',
  outline: 'none'
}}
onFocus={(e) => {
  e.target.style.borderColor = '#2563eb';
  e.target.style.boxShadow = '0 0 0 2px rgba(37, 99, 235, 0.5)';
}}
onBlur={(e) => {
  e.target.style.borderColor = '#d1d5db';
  e.target.style.boxShadow = 'none';
}}
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold text-gray-900 mb-1">
                      {uiText('Mã bưu điện', 'Postal code', '郵便番号')}
                    </label>
                    <input
                      type="text"
                      name="postalCode"
                      value={newCandidateData.postalCode}
                      onChange={handleNewCandidateInputChange}
                      placeholder="123-4567"
                      className="w-full px-2 py-1.5 border rounded text-xs"
style={{
  borderColor: '#d1d5db',
  outline: 'none'
}}
onFocus={(e) => {
  e.target.style.borderColor = '#2563eb';
  e.target.style.boxShadow = '0 0 0 2px rgba(37, 99, 235, 0.5)';
}}
onBlur={(e) => {
  e.target.style.borderColor = '#d1d5db';
  e.target.style.boxShadow = 'none';
}}
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold text-gray-900 mb-1">
                      {uiText('Địa chỉ hiện tại', 'Current address', '現住所')}
                    </label>
                    <input
                      type="text"
                      name="address"
                      value={newCandidateData.address}
                      onChange={handleNewCandidateInputChange}
                      placeholder="東京都渋谷区..."
                      className="w-full px-2 py-1.5 border rounded text-xs"
style={{
  borderColor: '#d1d5db',
  outline: 'none'
}}
onFocus={(e) => {
  e.target.style.borderColor = '#2563eb';
  e.target.style.boxShadow = '0 0 0 2px rgba(37, 99, 235, 0.5)';
}}
onBlur={(e) => {
  e.target.style.borderColor = '#d1d5db';
  e.target.style.boxShadow = 'none';
}}
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold text-gray-900 mb-1">
                      {uiText('Địa chỉ gốc', 'Home address', '出身地住所')}
                    </label>
                    <input
                      type="text"
                      name="addressOrigin"
                      value={newCandidateData.addressOrigin}
                      onChange={handleNewCandidateInputChange}
                      placeholder={uiText('Hà Nội, Việt Nam', 'Hanoi, Vietnam', 'ハノイ、ベトナム')}
                      className="w-full px-2 py-1.5 border rounded text-xs"
style={{
  borderColor: '#d1d5db',
  outline: 'none'
}}
onFocus={(e) => {
  e.target.style.borderColor = '#2563eb';
  e.target.style.boxShadow = '0 0 0 2px rgba(37, 99, 235, 0.5)';
}}
onBlur={(e) => {
  e.target.style.borderColor = '#d1d5db';
  e.target.style.boxShadow = 'none';
}}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] font-semibold mb-1" style={{ color: '#111827' }}>
                        {uiText('Có hộ chiếu', 'Has passport', 'パスポートあり')}
                      </label>
                      <select
                        name="passport"
                        value={newCandidateData.passport}
                        onChange={handleNewCandidateInputChange}
                        className="w-full px-2 py-1.5 border rounded text-xs"
style={{
  borderColor: '#d1d5db',
  outline: 'none'
}}
onFocus={(e) => {
  e.target.style.borderColor = '#2563eb';
  e.target.style.boxShadow = '0 0 0 2px rgba(37, 99, 235, 0.5)';
}}
onBlur={(e) => {
  e.target.style.borderColor = '#d1d5db';
  e.target.style.boxShadow = 'none';
}}
                      >
                        <option value="">{uiText('Chọn', 'Select', '選択')}</option>
                        <option value="1">{uiText('Có', 'Yes', 'あり')}</option>
                        <option value="0">{uiText('Không', 'No', 'なし')}</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold mb-1" style={{ color: '#111827' }}>
                        {uiText('Nơi cư trú hiện tại', 'Current residence', '現在の居住地')}
                      </label>
                      <select
                        name="currentResidence"
                        value={newCandidateData.currentResidence}
                        onChange={handleNewCandidateInputChange}
                        className="w-full px-2 py-1.5 border rounded text-xs"
style={{
  borderColor: '#d1d5db',
  outline: 'none'
}}
onFocus={(e) => {
  e.target.style.borderColor = '#2563eb';
  e.target.style.boxShadow = '0 0 0 2px rgba(37, 99, 235, 0.5)';
}}
onBlur={(e) => {
  e.target.style.borderColor = '#d1d5db';
  e.target.style.boxShadow = 'none';
}}
                      >
                        <option value="">{uiText('Chọn', 'Select', '選択')}</option>
                        <option value="1">{uiText('Việt Nam', 'Vietnam', 'ベトナム')}</option>
                        <option value="2">{uiText('Nhật Bản', 'Japan', '日本')}</option>
                        <option value="3">{uiText('Khác', 'Other', 'その他')}</option>
                      </select>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] font-semibold mb-1" style={{ color: '#111827' }}>
                        {uiText('Tư cách lưu trú - 在留資格', 'Residence status - 在留資格', '在留資格')}
                      </label>
                      <select
                        name="jpResidenceStatus"
                        value={newCandidateData.jpResidenceStatus}
                        onChange={handleNewCandidateInputChange}
                        className="w-full px-2 py-1.5 border rounded text-xs"
style={{
  borderColor: '#d1d5db',
  outline: 'none'
}}
onFocus={(e) => {
  e.target.style.borderColor = '#2563eb';
  e.target.style.boxShadow = '0 0 0 2px rgba(37, 99, 235, 0.5)';
}}
onBlur={(e) => {
  e.target.style.borderColor = '#d1d5db';
  e.target.style.boxShadow = 'none';
}}
                      >
                        <option value="">{uiText('Chọn', 'Select', '選択')}</option>
                        <option value="1">永住者</option>
                        <option value="2">定住者</option>
                        <option value="3">技術・人文知識・国際業務</option>
                        <option value="4">その他</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold mb-1" style={{ color: '#111827' }}>
                        {uiText('Ngày hết hạn visa', 'Visa expiry date', 'ビザ有効期限')}
                      </label>
                      <input
                        type="date"
                        name="visaExpirationDate"
                        value={newCandidateData.visaExpirationDate}
                        onChange={handleNewCandidateInputChange}
                        className="w-full px-2 py-1.5 border rounded text-xs"
style={{
  borderColor: '#d1d5db',
  outline: 'none'
}}
onFocus={(e) => {
  e.target.style.borderColor = '#2563eb';
  e.target.style.boxShadow = '0 0 0 2px rgba(37, 99, 235, 0.5)';
}}
onBlur={(e) => {
  e.target.style.borderColor = '#d1d5db';
  e.target.style.boxShadow = 'none';
}}
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] font-semibold mb-1" style={{ color: '#111827' }}>
                        {uiText('Quốc gia khác', 'Other country', 'その他の国')}
                      </label>
                      <input
                        type="text"
                        name="otherCountry"
                        value={newCandidateData.otherCountry}
                        onChange={handleNewCandidateInputChange}
                        placeholder="VD: USA"
                        className="w-full px-2 py-1.5 border rounded text-xs"
style={{
  borderColor: '#d1d5db',
  outline: 'none'
}}
onFocus={(e) => {
  e.target.style.borderColor = '#2563eb';
  e.target.style.boxShadow = '0 0 0 2px rgba(37, 99, 235, 0.5)';
}}
onBlur={(e) => {
  e.target.style.borderColor = '#d1d5db';
  e.target.style.boxShadow = 'none';
}}
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold mb-1" style={{ color: '#111827' }}>
                        {uiText('Có vợ/chồng', 'Married', '配偶者あり')}
                      </label>
                      <select
                        name="spouse"
                        value={newCandidateData.spouse}
                        onChange={handleNewCandidateInputChange}
                        className="w-full px-2 py-1.5 border rounded text-xs"
style={{
  borderColor: '#d1d5db',
  outline: 'none'
}}
onFocus={(e) => {
  e.target.style.borderColor = '#2563eb';
  e.target.style.boxShadow = '0 0 0 2px rgba(37, 99, 235, 0.5)';
}}
onBlur={(e) => {
  e.target.style.borderColor = '#d1d5db';
  e.target.style.boxShadow = 'none';
}}
                      >
                        <option value="">{uiText('Chọn', 'Select', '選択')}</option>
                        <option value="1">{uiText('Có', 'Yes', 'あり')}</option>
                        <option value="0">{uiText('Không', 'No', 'なし')}</option>
                      </select>
                    </div>
                  </div>
                </div>

                {/* Education & Work Experience */}
                <div className="space-y-3">
                  <h3 className="text-xs font-bold text-gray-900">{uiText('Học vấn & Kinh nghiệm', 'Education & experience', '学歴・職歴')}</h3>
                  
                  {/* Education */}
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <label className="block text-[10px] font-semibold text-gray-900">
                        {uiText('Học vấn', 'Education', '学歴')}
                      </label>
                      <button
                        type="button"
                        onClick={handleAddEducation}
                        onMouseEnter={() => setHoveredAddEducationButton(true)}
                        onMouseLeave={() => setHoveredAddEducationButton(false)}
                        className="text-[10px] flex items-center gap-1"
                        style={{
                          color: hoveredAddEducationButton ? '#1d4ed8' : '#2563eb'
                        }}
                      >
                        <Plus className="w-3 h-3" />
                        {uiText('Thêm', 'Add', '追加')}
                      </button>
                    </div>
                    {newCandidateData.educations.map((edu, index) => (
                      <div key={index} className="mb-2 p-2 border border-gray-200 rounded-lg space-y-2">
                        <div className="grid grid-cols-3 gap-2">
                          <input
                            type="text"
                            placeholder={uiText('Năm', 'Year', '年')}
                            value={edu.year || ''}
                            onChange={(e) => updateEducation(index, 'year', e.target.value)}
                            className="px-2 py-1.5 border rounded text-xs"
style={{
  borderColor: '#d1d5db',
  outline: 'none'
}}
onFocus={(e) => {
  e.target.style.borderColor = '#2563eb';
  e.target.style.boxShadow = '0 0 0 2px rgba(37, 99, 235, 0.5)';
}}
onBlur={(e) => {
  e.target.style.borderColor = '#d1d5db';
  e.target.style.boxShadow = 'none';
}}
                          />
                          <input
                            type="text"
                            placeholder={uiText('Tháng', 'Month', '月')}
                            value={edu.month || ''}
                            onChange={(e) => updateEducation(index, 'month', e.target.value)}
                            className="px-2 py-1.5 border rounded text-xs"
style={{
  borderColor: '#d1d5db',
  outline: 'none'
}}
onFocus={(e) => {
  e.target.style.borderColor = '#2563eb';
  e.target.style.boxShadow = '0 0 0 2px rgba(37, 99, 235, 0.5)';
}}
onBlur={(e) => {
  e.target.style.borderColor = '#d1d5db';
  e.target.style.boxShadow = 'none';
}}
                          />
                          <button
                            type="button"
                            onClick={() => removeEducation(index)}
                            onMouseEnter={() => setHoveredRemoveEducationButtonIndex(index)}
                            onMouseLeave={() => setHoveredRemoveEducationButtonIndex(null)}
                            className="p-1.5"
                            style={{
                              color: hoveredRemoveEducationButtonIndex === index ? '#b91c1c' : '#ef4444'
                            }}
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                        <textarea
                          placeholder={uiText('Nội dung học vấn...', 'Education details...', '学歴の内容...')}
                          value={edu.content || ''}
                          onChange={(e) => updateEducation(index, 'content', e.target.value)}
                          rows="2"
                          className="w-full px-2 py-1.5 border rounded text-xs resize-none"
style={{
  borderColor: '#d1d5db',
  outline: 'none'
}}
onFocus={(e) => {
  e.target.style.borderColor = '#2563eb';
  e.target.style.boxShadow = '0 0 0 2px rgba(37, 99, 235, 0.5)';
}}
onBlur={(e) => {
  e.target.style.borderColor = '#d1d5db';
  e.target.style.boxShadow = 'none';
}}
                        />
                      </div>
                    ))}
                  </div>

                  {/* Work Experience */}
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <label className="block text-[10px] font-semibold text-gray-900">
                        {uiText('Kinh nghiệm làm việc', 'Work experience', '職歴')}
                      </label>
                      <button
                        type="button"
                        onClick={handleAddWorkExperience}
                        onMouseEnter={() => setHoveredAddWorkExperienceButton(true)}
                        onMouseLeave={() => setHoveredAddWorkExperienceButton(false)}
                        className="text-[10px] flex items-center gap-1"
                        style={{
                          color: hoveredAddWorkExperienceButton ? '#1d4ed8' : '#2563eb'
                        }}
                      >
                        <Plus className="w-3 h-3" />
                        {uiText('Thêm', 'Add', '追加')}
                      </button>
                    </div>
                    {newCandidateData.workExperiences.map((exp, index) => (
                      <div key={index} className="mb-2 p-2 border border-gray-200 rounded-lg space-y-2">
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="text"
                            placeholder={uiText('Thời gian', 'Period', '期間')}
                            value={exp.period || ''}
                            onChange={(e) => updateEmployment(index, 'period', e.target.value)}
                            className="px-2 py-1.5 border rounded text-xs"
style={{
  borderColor: '#d1d5db',
  outline: 'none'
}}
onFocus={(e) => {
  e.target.style.borderColor = '#2563eb';
  e.target.style.boxShadow = '0 0 0 2px rgba(37, 99, 235, 0.5)';
}}
onBlur={(e) => {
  e.target.style.borderColor = '#d1d5db';
  e.target.style.boxShadow = 'none';
}}
                          />
                          <input
                            type="text"
                            placeholder={uiText('Tên công ty', 'Company name', '会社名')}
                            value={exp.company_name || ''}
                            onChange={(e) => updateEmployment(index, 'company_name', e.target.value)}
                            className="px-2 py-1.5 border rounded text-xs"
style={{
  borderColor: '#d1d5db',
  outline: 'none'
}}
onFocus={(e) => {
  e.target.style.borderColor = '#2563eb';
  e.target.style.boxShadow = '0 0 0 2px rgba(37, 99, 235, 0.5)';
}}
onBlur={(e) => {
  e.target.style.borderColor = '#d1d5db';
  e.target.style.boxShadow = 'none';
}}
                          />
                        </div>
                        <input
                          type="text"
                          placeholder={uiText('Mục đích kinh doanh', 'Business purpose', '事業内容')}
                          value={exp.business_purpose || ''}
                          onChange={(e) => updateEmployment(index, 'business_purpose', e.target.value)}
                          className="w-full px-2 py-1.5 border rounded text-xs"
style={{
  borderColor: '#d1d5db',
  outline: 'none'
}}
onFocus={(e) => {
  e.target.style.borderColor = '#2563eb';
  e.target.style.boxShadow = '0 0 0 2px rgba(37, 99, 235, 0.5)';
}}
onBlur={(e) => {
  e.target.style.borderColor = '#d1d5db';
  e.target.style.boxShadow = 'none';
}}
                        />
                        <input
                          type="text"
                          placeholder={uiText('Quy mô/Vai trò', 'Scale / Role', '規模・役割')}
                          value={exp.scale_role || ''}
                          onChange={(e) => updateEmployment(index, 'scale_role', e.target.value)}
                          className="w-full px-2 py-1.5 border rounded text-xs"
style={{
  borderColor: '#d1d5db',
  outline: 'none'
}}
onFocus={(e) => {
  e.target.style.borderColor = '#2563eb';
  e.target.style.boxShadow = '0 0 0 2px rgba(37, 99, 235, 0.5)';
}}
onBlur={(e) => {
  e.target.style.borderColor = '#d1d5db';
  e.target.style.boxShadow = 'none';
}}
                        />
                        <textarea
                          placeholder={uiText('Mô tả công việc...', 'Job description...', '業務内容...')}
                          value={exp.description || ''}
                          onChange={(e) => updateEmployment(index, 'description', e.target.value)}
                          rows="2"
                          className="w-full px-2 py-1.5 border rounded text-xs resize-none"
style={{
  borderColor: '#d1d5db',
  outline: 'none'
}}
onFocus={(e) => {
  e.target.style.borderColor = '#2563eb';
  e.target.style.boxShadow = '0 0 0 2px rgba(37, 99, 235, 0.5)';
}}
onBlur={(e) => {
  e.target.style.borderColor = '#d1d5db';
  e.target.style.boxShadow = 'none';
}}
                        />
                        <div className="flex gap-2">
                          <input
                            type="text"
                            placeholder={uiText('Công cụ/Công nghệ', 'Tools / Technologies', 'ツール・技術')}
                            value={exp.tools_tech || ''}
                            onChange={(e) => updateEmployment(index, 'tools_tech', e.target.value)}
                            className="flex-1 px-2 py-1.5 border border-gray-300 rounded text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
                          />
                          <button
                            type="button"
                            onClick={() => removeEmployment(index)}
                            onMouseEnter={() => setHoveredRemoveWorkExperienceButtonIndex(index)}
                            onMouseLeave={() => setHoveredRemoveWorkExperienceButtonIndex(null)}
                            className="p-1.5"
                            style={{
                              color: hoveredRemoveWorkExperienceButtonIndex === index ? '#b91c1c' : '#ef4444'
                            }}
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Skills & Certificates */}
                <div className="space-y-3">
                  <h3 className="text-xs font-bold text-gray-900">{uiText('Kỹ năng & Chứng chỉ', 'Skills & certificates', 'スキル・資格')}</h3>
                  
                  <div>
                    <label className="block text-[10px] font-semibold text-gray-900 mb-1">
                      {uiText('Kỹ năng kỹ thuật', 'Technical skills', '技術スキル')}
                    </label>
                    <textarea
                      name="technicalSkills"
                      value={newCandidateData.technicalSkills}
                      onChange={handleNewCandidateInputChange}
                      placeholder="VD: Java, React, Node.js..."
                      rows="3"
                      className="w-full px-2 py-1.5 border rounded text-xs resize-none"
style={{
  borderColor: '#d1d5db',
  outline: 'none'
}}
onFocus={(e) => {
  e.target.style.borderColor = '#2563eb';
  e.target.style.boxShadow = '0 0 0 2px rgba(37, 99, 235, 0.5)';
}}
onBlur={(e) => {
  e.target.style.borderColor = '#d1d5db';
  e.target.style.boxShadow = 'none';
}}
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <label className="block text-[10px] font-semibold text-gray-900">
                        {uiText('Chứng chỉ', 'Certificates', '資格')}
                      </label>
                      <button
                        type="button"
                        onClick={handleAddCertificate}
                        onMouseEnter={() => setHoveredAddCertificateButton(true)}
                        onMouseLeave={() => setHoveredAddCertificateButton(false)}
                        className="text-[10px] flex items-center gap-1"
                        style={{
                          color: hoveredAddCertificateButton ? '#1d4ed8' : '#2563eb'
                        }}
                      >
                        <Plus className="w-3 h-3" />
                        {uiText('Thêm', 'Add', '追加')}
                      </button>
                    </div>
                    {newCandidateData.certificates.map((cert, index) => (
                      <div key={index} className="mb-2 p-2 border border-gray-200 rounded-lg">
                        <div className="grid grid-cols-4 gap-2">
                          <input
                            type="text"
                            placeholder={uiText('Năm', 'Year', '年')}
                            value={cert.year || ''}
                            onChange={(e) => updateCertificate(index, 'year', e.target.value)}
                            className="px-2 py-1.5 border rounded text-xs"
style={{
  borderColor: '#d1d5db',
  outline: 'none'
}}
onFocus={(e) => {
  e.target.style.borderColor = '#2563eb';
  e.target.style.boxShadow = '0 0 0 2px rgba(37, 99, 235, 0.5)';
}}
onBlur={(e) => {
  e.target.style.borderColor = '#d1d5db';
  e.target.style.boxShadow = 'none';
}}
                          />
                          <input
                            type="text"
                            placeholder={uiText('Tháng', 'Month', '月')}
                            value={cert.month || ''}
                            onChange={(e) => updateCertificate(index, 'month', e.target.value)}
                            className="px-2 py-1.5 border rounded text-xs"
style={{
  borderColor: '#d1d5db',
  outline: 'none'
}}
onFocus={(e) => {
  e.target.style.borderColor = '#2563eb';
  e.target.style.boxShadow = '0 0 0 2px rgba(37, 99, 235, 0.5)';
}}
onBlur={(e) => {
  e.target.style.borderColor = '#d1d5db';
  e.target.style.boxShadow = 'none';
}}
                          />
                          <input
                            type="text"
                            placeholder={uiText('Tên chứng chỉ', 'Certificate name', '資格名')}
                            value={cert.name || ''}
                            onChange={(e) => updateCertificate(index, 'name', e.target.value)}
                            className="px-2 py-1.5 border rounded text-xs"
style={{
  borderColor: '#d1d5db',
  outline: 'none'
}}
onFocus={(e) => {
  e.target.style.borderColor = '#2563eb';
  e.target.style.boxShadow = '0 0 0 2px rgba(37, 99, 235, 0.5)';
}}
onBlur={(e) => {
  e.target.style.borderColor = '#d1d5db';
  e.target.style.boxShadow = 'none';
}}
                          />
                          <button
                            type="button"
                            onClick={() => removeCertificate(index)}
                            onMouseEnter={() => setHoveredRemoveCertificateButtonIndex(index)}
                            onMouseLeave={() => setHoveredRemoveCertificateButtonIndex(null)}
                            className="p-1.5"
                            style={{
                              color: hoveredRemoveCertificateButtonIndex === index ? '#b91c1c' : '#ef4444'
                            }}
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] font-semibold mb-1" style={{ color: '#111827' }}>
                        JLPT Level - 日本語能力試験
                      </label>
                      <div className="flex items-center border border-gray-300 rounded focus-within:ring-2 focus-within:ring-blue-600">
                        <span className="px-2 py-1.5 text-xs text-gray-500 bg-gray-50 rounded-l border-r border-gray-300">N</span>
                        <input
                          type="number"
                          name="jlptLevel"
                          value={newCandidateData.jlptLevel}
                          onChange={handleNewCandidateInputChange}
                          placeholder="VD: 3"
                          min="1"
                          max="5"
                          className="flex-1 px-2 py-1.5 text-xs focus:outline-none bg-transparent"
                        />
                      </div>
                      <p className="text-[9px] text-gray-500 mt-0.5">{uiText('Nhập số từ 1 (N1) đến 5 (N5)', 'Enter a number from 1 (N1) to 5 (N5)', '1（N1）から5（N5）の数字を入力')}</p>
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold mb-1" style={{ color: '#111827' }}>
                        {uiText('Số năm kinh nghiệm - 経験年数', 'Years of experience - 経験年数', '経験年数')}
                      </label>
                      <input
                        type="number"
                        name="experienceYears"
                        value={newCandidateData.experienceYears}
                        onChange={handleNewCandidateInputChange}
                        placeholder="VD: 3"
                        min="0"
                        className="w-full px-2 py-1.5 border rounded text-xs"
style={{
  borderColor: '#d1d5db',
  outline: 'none'
}}
onFocus={(e) => {
  e.target.style.borderColor = '#2563eb';
  e.target.style.boxShadow = '0 0 0 2px rgba(37, 99, 235, 0.5)';
}}
onBlur={(e) => {
  e.target.style.borderColor = '#d1d5db';
  e.target.style.boxShadow = 'none';
}}
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] font-semibold mb-1" style={{ color: '#111827' }}>
                        {uiText('Chuyên ngành - 専門分野', 'Specialty - 専門分野', '専門分野')}
                      </label>
                      <input
                        type="number"
                        name="specialization"
                        value={newCandidateData.specialization}
                        onChange={handleNewCandidateInputChange}
                        placeholder={uiText('ID chuyên ngành', 'Specialty ID', '専門分野ID')}
                        min="0"
                        className="w-full px-2 py-1.5 border rounded text-xs"
style={{
  borderColor: '#d1d5db',
  outline: 'none'
}}
onFocus={(e) => {
  e.target.style.borderColor = '#2563eb';
  e.target.style.boxShadow = '0 0 0 2px rgba(37, 99, 235, 0.5)';
}}
onBlur={(e) => {
  e.target.style.borderColor = '#d1d5db';
  e.target.style.boxShadow = 'none';
}}
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold mb-1" style={{ color: '#111827' }}>
                        {uiText('Bằng cấp - 資格', 'Qualification - 資格', '資格')}
                      </label>
                      <input
                        type="number"
                        name="qualification"
                        value={newCandidateData.qualification}
                        onChange={handleNewCandidateInputChange}
                        placeholder={uiText('ID bằng cấp', 'Qualification ID', '資格ID')}
                        min="0"
                        className="w-full px-2 py-1.5 border rounded text-xs"
style={{
  borderColor: '#d1d5db',
  outline: 'none'
}}
onFocus={(e) => {
  e.target.style.borderColor = '#2563eb';
  e.target.style.boxShadow = '0 0 0 2px rgba(37, 99, 235, 0.5)';
}}
onBlur={(e) => {
  e.target.style.borderColor = '#d1d5db';
  e.target.style.boxShadow = 'none';
}}
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold text-gray-900 mb-2">
                      {uiText('Công cụ đã học - 学習したツール', 'Tools studied - 学習したツール', '学習したツール')}
                    </label>
                    <div className="space-y-1.5">
                      {newCandidateData.learnedTools.map((tool, index) => (
                        <div key={index} className="flex gap-1.5">
                          <input
                            type="text"
                            value={tool}
                            onChange={(e) => updateLearnedTool(index, e.target.value)}
                            placeholder="VD: React, Python, Docker..."
                            className="flex-1 px-2 py-1.5 border border-gray-300 rounded text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
                          />
                          <button
                            type="button"
                            onClick={() => removeLearnedTool(index)}
                            onMouseEnter={() => setHoveredRemoveLearnedToolButtonIndex(index)}
                            onMouseLeave={() => setHoveredRemoveLearnedToolButtonIndex(null)}
                            className="p-1.5"
                            style={{
                              color: hoveredRemoveLearnedToolButtonIndex === index ? '#b91c1c' : '#ef4444'
                            }}
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                      <button
                        type="button"
                        onClick={handleAddLearnedTool}
                        onMouseEnter={() => setHoveredAddLearnedToolButton(true)}
                        onMouseLeave={() => setHoveredAddLearnedToolButton(false)}
                        className="text-[10px] flex items-center gap-1"
                        style={{
                          color: hoveredAddLearnedToolButton ? '#1d4ed8' : '#2563eb'
                        }}
                      >
                        <Plus className="w-3 h-3" />
                        {uiText('Thêm công cụ đã học', 'Add studied tool', '学習したツールを追加')}
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold text-gray-900 mb-2">
                      {uiText('Công cụ có kinh nghiệm - 経験のあるツール', 'Tools with experience - 経験のあるツール', '経験のあるツール')}
                    </label>
                    <div className="space-y-1.5">
                      {newCandidateData.experienceTools.map((tool, index) => (
                        <div key={index} className="flex gap-1.5">
                          <input
                            type="text"
                            value={tool}
                            onChange={(e) => updateExperienceTool(index, e.target.value)}
                            placeholder="VD: AWS, Kubernetes, TypeScript..."
                            className="flex-1 px-2 py-1.5 border border-gray-300 rounded text-xs focus:outline-none focus:ring-2 focus:ring-blue-600"
                          />
                          <button
                            type="button"
                            onClick={() => removeExperienceTool(index)}
                            onMouseEnter={() => setHoveredRemoveExperienceToolButtonIndex(index)}
                            onMouseLeave={() => setHoveredRemoveExperienceToolButtonIndex(null)}
                            className="p-1.5"
                            style={{
                              color: hoveredRemoveExperienceToolButtonIndex === index ? '#b91c1c' : '#ef4444'
                            }}
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                      <button
                        type="button"
                        onClick={handleAddExperienceTool}
                        onMouseEnter={() => setHoveredAddExperienceToolButton(true)}
                        onMouseLeave={() => setHoveredAddExperienceToolButton(false)}
                        className="text-[10px] flex items-center gap-1"
                        style={{
                          color: hoveredAddExperienceToolButton ? '#1d4ed8' : '#2563eb'
                        }}
                      >
                        <Plus className="w-3 h-3" />
                        {uiText('Thêm công cụ có kinh nghiệm', 'Add tool with experience', '経験のあるツールを追加')}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Self Introduction */}
                <div className="space-y-3">
                  <h3 className="text-xs font-bold text-gray-900">{uiText('Giới thiệu bản thân', 'Self-introduction', '自己紹介')}</h3>
                  
                  <div>
                    <label className="block text-[10px] font-semibold text-gray-900 mb-1">
                      {uiText('Tóm tắt sự nghiệp', 'Career summary', '職務要約')}
                    </label>
                    <textarea
                      name="careerSummary"
                      value={newCandidateData.careerSummary}
                      onChange={handleNewCandidateInputChange}
                      placeholder={uiText('Tóm tắt về sự nghiệp của bạn...', 'Summary of your career...', 'これまでのキャリアの要約...')}
                      rows="3"
                      className="w-full px-2 py-1.5 border rounded text-xs resize-none"
style={{
  borderColor: '#d1d5db',
  outline: 'none'
}}
onFocus={(e) => {
  e.target.style.borderColor = '#2563eb';
  e.target.style.boxShadow = '0 0 0 2px rgba(37, 99, 235, 0.5)';
}}
onBlur={(e) => {
  e.target.style.borderColor = '#d1d5db';
  e.target.style.boxShadow = 'none';
}}
                    />
                  </div>
                  
                  <div>
                    <label className="block text-[10px] font-semibold text-gray-900 mb-1">
                      {uiText('Điểm mạnh', 'Strengths', '強み')}
                    </label>
                    <textarea
                      name="strengths"
                      value={newCandidateData.strengths}
                      onChange={handleNewCandidateInputChange}
                      placeholder={uiText('Điểm mạnh của bạn...', 'Your strengths...', 'あなたの強み...')}
                      rows="2"
                      className="w-full px-2 py-1.5 border rounded text-xs resize-none"
style={{
  borderColor: '#d1d5db',
  outline: 'none'
}}
onFocus={(e) => {
  e.target.style.borderColor = '#2563eb';
  e.target.style.boxShadow = '0 0 0 2px rgba(37, 99, 235, 0.5)';
}}
onBlur={(e) => {
  e.target.style.borderColor = '#d1d5db';
  e.target.style.boxShadow = 'none';
}}
                    />
                  </div>
                  
                  <div>
                    <label className="block text-[10px] font-semibold text-gray-900 mb-1">
                      {uiText('Động lực', 'Motivation', '志望動機')}
                    </label>
                    <textarea
                      name="motivation"
                      value={newCandidateData.motivation}
                      onChange={handleNewCandidateInputChange}
                      placeholder={uiText('Động lực làm việc của bạn...', 'Your work motivation...', 'あなたの仕事への動機...')}
                      rows="2"
                      className="w-full px-2 py-1.5 border rounded text-xs resize-none"
style={{
  borderColor: '#d1d5db',
  outline: 'none'
}}
onFocus={(e) => {
  e.target.style.borderColor = '#2563eb';
  e.target.style.boxShadow = '0 0 0 2px rgba(37, 99, 235, 0.5)';
}}
onBlur={(e) => {
  e.target.style.borderColor = '#d1d5db';
  e.target.style.boxShadow = 'none';
}}
                    />
                  </div>
                </div>

                {/* Preferences */}
                <div className="space-y-3">
                  <h3 className="text-xs font-bold text-gray-900">{uiText('Nguyện vọng', 'Preferences', '希望条件')}</h3>
                  
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] font-semibold mb-1" style={{ color: '#111827' }}>
                        {uiText('Lương hiện tại', 'Current salary', '現在の年収')}
                      </label>
                      <input
                        type="text"
                        name="currentSalary"
                        value={newCandidateData.currentSalary}
                        onChange={handleNewCandidateInputChange}
                        placeholder="VD: 500万円"
                        className="w-full px-2 py-1.5 border rounded text-xs"
style={{
  borderColor: '#d1d5db',
  outline: 'none'
}}
onFocus={(e) => {
  e.target.style.borderColor = '#2563eb';
  e.target.style.boxShadow = '0 0 0 2px rgba(37, 99, 235, 0.5)';
}}
onBlur={(e) => {
  e.target.style.borderColor = '#d1d5db';
  e.target.style.boxShadow = 'none';
}}
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold mb-1" style={{ color: '#111827' }}>
                        {uiText('Lương mong muốn', 'Desired salary', '希望年収')}
                      </label>
                      <input
                        type="text"
                        name="desiredSalary"
                        value={newCandidateData.desiredSalary}
                        onChange={handleNewCandidateInputChange}
                        placeholder="VD: 700万円"
                        className="w-full px-2 py-1.5 border rounded text-xs"
style={{
  borderColor: '#d1d5db',
  outline: 'none'
}}
onFocus={(e) => {
  e.target.style.borderColor = '#2563eb';
  e.target.style.boxShadow = '0 0 0 2px rgba(37, 99, 235, 0.5)';
}}
onBlur={(e) => {
  e.target.style.borderColor = '#d1d5db';
  e.target.style.boxShadow = 'none';
}}
                      />
                    </div>
                  </div>
                  
                  <div>
                    <label className="block text-[10px] font-semibold text-gray-900 mb-1">
                      {uiText('Vị trí mong muốn', 'Desired position', '希望職種')}
                    </label>
                    <input
                      type="text"
                      name="desiredPosition"
                      value={newCandidateData.desiredPosition}
                      onChange={handleNewCandidateInputChange}
                      placeholder="VD: Software Engineer"
                      className="w-full px-2 py-1.5 border rounded text-xs"
style={{
  borderColor: '#d1d5db',
  outline: 'none'
}}
onFocus={(e) => {
  e.target.style.borderColor = '#2563eb';
  e.target.style.boxShadow = '0 0 0 2px rgba(37, 99, 235, 0.5)';
}}
onBlur={(e) => {
  e.target.style.borderColor = '#d1d5db';
  e.target.style.boxShadow = 'none';
}}
                    />
                  </div>
                  
                  <div>
                    <label className="block text-[10px] font-semibold text-gray-900 mb-1">
                      {uiText('Địa điểm làm việc mong muốn', 'Desired work location', '希望勤務地')}
                    </label>
                    <input
                      type="text"
                      name="desiredLocation"
                      value={newCandidateData.desiredLocation}
                      onChange={handleNewCandidateInputChange}
                      placeholder="VD: Tokyo"
                      className="w-full px-2 py-1.5 border rounded text-xs"
style={{
  borderColor: '#d1d5db',
  outline: 'none'
}}
onFocus={(e) => {
  e.target.style.borderColor = '#2563eb';
  e.target.style.boxShadow = '0 0 0 2px rgba(37, 99, 235, 0.5)';
}}
onBlur={(e) => {
  e.target.style.borderColor = '#d1d5db';
  e.target.style.boxShadow = 'none';
}}
                    />
                  </div>
                  
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] font-semibold mb-1" style={{ color: '#111827' }}>
                        {uiText('Thời gian nhập công ty', 'Joining time', '入社時期')}
                      </label>
                      <input
                        type="text"
                        name="nyushaTime"
                        value={newCandidateData.nyushaTime}
                        onChange={handleNewCandidateInputChange}
                        placeholder="VD: 2025年4月"
                        className="w-full px-2 py-1.5 border rounded text-xs"
style={{
  borderColor: '#d1d5db',
  outline: 'none'
}}
onFocus={(e) => {
  e.target.style.borderColor = '#2563eb';
  e.target.style.boxShadow = '0 0 0 2px rgba(37, 99, 235, 0.5)';
}}
onBlur={(e) => {
  e.target.style.borderColor = '#d1d5db';
  e.target.style.boxShadow = 'none';
}}
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold mb-1" style={{ color: '#111827' }}>
                        {uiText('Thời gian phỏng vấn', 'Interview time', '面接日時')}
                      </label>
                      <input
                        type="text"
                        name="interviewTime"
                        value={newCandidateData.interviewTime}
                        onChange={handleNewCandidateInputChange}
                        placeholder="VD: 2025年3月"
                        className="w-full px-2 py-1.5 border rounded text-xs"
style={{
  borderColor: '#d1d5db',
  outline: 'none'
}}
onFocus={(e) => {
  e.target.style.borderColor = '#2563eb';
  e.target.style.boxShadow = '0 0 0 2px rgba(37, 99, 235, 0.5)';
}}
onBlur={(e) => {
  e.target.style.borderColor = '#d1d5db';
  e.target.style.boxShadow = 'none';
}}
                      />
                    </div>
                  </div>
                  
                  <div>
                    <label className="block text-[10px] font-semibold text-gray-900 mb-1">
                      {uiText('Ngày bắt đầu mong muốn', 'Desired start date', '希望開始日')}
                    </label>
                    <input
                      type="date"
                      name="desiredStartDate"
                      value={newCandidateData.desiredStartDate}
                      onChange={handleNewCandidateInputChange}
                      className="w-full px-2 py-1.5 border rounded text-xs"
style={{
  borderColor: '#d1d5db',
  outline: 'none'
}}
onFocus={(e) => {
  e.target.style.borderColor = '#2563eb';
  e.target.style.boxShadow = '0 0 0 2px rgba(37, 99, 235, 0.5)';
}}
onBlur={(e) => {
  e.target.style.borderColor = '#d1d5db';
  e.target.style.boxShadow = 'none';
}}
                    />
                  </div>
                </div>

                {/* Additional Information */}
                <div className="space-y-3">
                  <h3 className="text-xs font-bold text-gray-900">{uiText('Thông tin bổ sung', 'Additional information', '追加情報')}</h3>
                  
                  <div>
                    <label className="block text-[10px] font-semibold text-gray-900 mb-1">
                      {uiText('Tài liệu khác', 'Other documents', 'その他の書類')}
                    </label>
                    <input
                      type="text"
                      name="otherDocuments"
                      value={newCandidateData.otherDocuments}
                      onChange={handleNewCandidateInputChange}
                      placeholder="VD: Portfolio, GitHub..."
                      className="w-full px-2 py-1.5 border rounded text-xs"
style={{
  borderColor: '#d1d5db',
  outline: 'none'
}}
onFocus={(e) => {
  e.target.style.borderColor = '#2563eb';
  e.target.style.boxShadow = '0 0 0 2px rgba(37, 99, 235, 0.5)';
}}
onBlur={(e) => {
  e.target.style.borderColor = '#d1d5db';
  e.target.style.boxShadow = 'none';
}}
                    />
                  </div>
                  
                  <div>
                    <label className="block text-[10px] font-semibold text-gray-900 mb-1">
                      {uiText('Ghi chú', 'Notes', '備考')}
                    </label>
                    <textarea
                      name="notes"
                      value={newCandidateData.notes}
                      onChange={handleNewCandidateInputChange}
                      placeholder={uiText('Ghi chú về ứng viên...', 'Notes about the candidate...', '候補者に関するメモ...')}
                      rows="3"
                      className="w-full px-2 py-1.5 border rounded text-xs resize-none"
style={{
  borderColor: '#d1d5db',
  outline: 'none'
}}
onFocus={(e) => {
  e.target.style.borderColor = '#2563eb';
  e.target.style.boxShadow = '0 0 0 2px rgba(37, 99, 235, 0.5)';
}}
onBlur={(e) => {
  e.target.style.borderColor = '#d1d5db';
  e.target.style.boxShadow = 'none';
}}
                    />
                  </div>
                </div>

                {/* CV Upload */}
                <div className="space-y-2">
                  <h3 className="text-xs font-bold text-gray-900">Upload CV</h3>
                  {cvFiles.length === 0 ? (
                    <div 
                      className="border-2 border-dashed rounded-lg p-4 text-center transition-colors"
                      onMouseEnter={() => setHoveredUploadArea(true)}
                      onMouseLeave={() => setHoveredUploadArea(false)}
                      style={{
                        borderColor: hoveredUploadArea ? '#2563eb' : '#d1d5db'
                      }}
                    >
                      <label htmlFor="cv-upload" className="cursor-pointer">
                        <div className="flex flex-col items-center gap-2">
                          <Upload className="w-6 h-6" style={{ color: '#9ca3af' }} />
                          <p className="text-xs font-semibold" style={{ color: '#111827' }}>{uiText('Chọn file PDF', 'Select PDF file', 'PDFファイルを選択')}</p>
                          <p className="text-[10px]" style={{ color: '#6b7280' }}>{uiText('Tự động trích xuất dữ liệu', 'Extract data automatically', 'データを自動抽出')}</p>
                        </div>
                        <input
                          id="cv-upload"
                          type="file"
                          accept=".pdf"
                          multiple
                          onChange={handleFileUpload}
                          className="hidden"
                        />
                      </label>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {cvFiles.map((file, index) => (
                        <div key={index} className="rounded-lg p-2 border flex items-center justify-between" style={{ backgroundColor: '#f9fafb', borderColor: '#e5e7eb' }}>
                          <div className="flex items-center gap-2">
                            <FileText className="w-4 h-4" style={{ color: '#2563eb' }} />
                            <div>
                              <p className="text-xs font-medium" style={{ color: '#111827' }}>{file.name}</p>
                              <p className="text-[10px]" style={{ color: '#6b7280' }}>{(file.size / 1024 / 1024).toFixed(2)} MB</p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleRemoveCV(index)}
                            onMouseEnter={() => setHoveredRemoveCVButtonIndex(index)}
                            onMouseLeave={() => setHoveredRemoveCVButtonIndex(null)}
                            className="disabled:opacity-50"
                            disabled={isParsing}
                            style={{
                              color: hoveredRemoveCVButtonIndex === index ? '#dc2626' : '#9ca3af'
                            }}
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                      {isParsing && (
                        <div className="border rounded-lg p-2" style={{ backgroundColor: '#eff6ff', borderColor: '#bfdbfe' }}>
                          <p className="text-xs" style={{ color: '#1e40af' }}>
                            {uiText('Đang phân tích...', 'Analyzing...', '解析中...')} ({parseProgress.current}/{parseProgress.total})
                          </p>
                        </div>
                      )}
                      {parseError && (
                        <div className="border rounded-lg p-2 text-xs" style={{ backgroundColor: '#fef2f2', borderColor: '#fecaca', color: '#991b1b' }}>
                          {parseError}
                        </div>
                      )}
                      {parseSuccess && (
                        <div className="border rounded-lg p-2 text-xs" style={{ backgroundColor: '#f0fdf4', borderColor: '#bbf7d0', color: '#166534' }}>
                          {parseSuccess}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Note: Simplified - full form can be expanded if needed */}
                <div className="border rounded-lg p-2" style={{ backgroundColor: '#eff6ff', borderColor: '#bfdbfe' }}>
                  <p className="text-[10px]" style={{ color: '#1e40af' }}>
                    {uiText('Hệ thống sẽ tự động điền thông tin từ CV đã upload. Bạn có thể chỉnh sửa sau.', 'The system will automatically fill in the information from the uploaded CV. You can edit it afterwards.', 'アップロードされたCVから情報を自動入力します。後から編集できます。')}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Job Selection */}
          <div className="rounded-lg p-3 border" style={{ backgroundColor: 'white', borderColor: '#e5e7eb' }}>
            <div className="flex items-center justify-between mb-2 pb-2 border-b" style={{ borderColor: '#e5e7eb' }}>
              <h2 className="text-xs font-bold flex items-center gap-1.5" style={{ color: '#111827' }}>
                <Briefcase className="w-3.5 h-3.5" style={{ color: '#2563eb' }} />
                {uiText('Công việc', 'Job', '求人')} <span style={{ color: '#ef4444' }}>*</span>
              </h2>
              <div className="flex items-center gap-1.5">
                {formData.jobId && (
                  <button
                    type="button"
                    onClick={() => navigate(`/admin/jobs/${formData.jobId}/edit`)}
                    className="text-[10px] sm:text-xs flex items-center gap-1 px-2 py-1 rounded-full border"
                    style={{ borderColor: '#d1d5db', color: '#2563eb' }}
                  >
                    <Edit className="w-3 h-3" />
                    {uiText('Chỉnh sửa job', 'Edit job', '求人を編集')}
                  </button>
                )}
                {!isEditMode && (
                  <button
                    type="button"
                    onClick={() => navigate('/admin/jobs/create')}
                    onMouseEnter={() => setHoveredCreateJobButton(true)}
                    onMouseLeave={() => setHoveredCreateJobButton(false)}
                    className="text-[10px] sm:text-xs flex items-center gap-1 px-2 py-1 rounded-full font-semibold"
                    style={{ color: hoveredCreateJobButton ? '#1d4ed8' : '#2563eb' }}
                  >
                    <Plus className="w-3 h-3" />
                    {uiText('Tạo job mới', 'Create new job', '新規求人を作成')}
                  </button>
                )}
              </div>
            </div>
            <div className="space-y-2">
              {!isEditMode && (
              <div>
                <label className="block text-[10px] sm:text-xs font-semibold mb-1" style={{ color: '#111827' }}>
                  {uiText('Tìm kiếm công việc', 'Search jobs', '求人を検索')}
                </label>
                <div className="flex items-center px-3 py-1.5 rounded-full bg-white text-[12px] sm:text-xs min-w-0 border" style={{ borderColor: '#e5e7eb' }}>
                  <Search className="w-3.5 h-3.5 mr-2 flex-shrink-0" style={{ color: '#9ca3af' }} />
                  <input
                    type="text"
                    placeholder={uiText('Nhập tên job, ID hoặc công ty...', 'Enter job name, ID or company...', '求人名、ID、会社名を入力...')}
                    value={jobSearch}
                    onChange={(e) => setJobSearch(e.target.value)}
                    onKeyPress={(e) => e.key === 'Enter' && handleJobSearch()}
                    className="flex-1 bg-transparent outline-none min-w-0 text-[12px] sm:text-xs"
                  />
                </div>
              </div>
              )}

              {/* Selected Job */}
              {formData.jobId && (
                <div className="p-3 border rounded-lg" style={{ backgroundColor: '#eff6ff', borderColor: '#bfdbfe' }}>
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-xs font-medium" style={{ color: '#1e3a8a' }}>{uiText('Đã chọn:', 'Selected:', '選択中:')} {formData.jobTitle}</div>
                      <div className="text-[10px] mt-1" style={{ color: '#1d4ed8' }}>ID: {formData.jobId}</div>
                    </div>
                    {!isEditMode && (
                      <button
                        type="button"
                        onClick={() => {
                          setFormData(prev => ({ ...prev, jobId: '', jobTitle: '' }));
                          setSelectedJob(null);
                          setJobSearch('');
                        }}
                        onMouseEnter={() => setHoveredRemoveJobButton(true)}
                        onMouseLeave={() => setHoveredRemoveJobButton(false)}
                        style={{
                          color: hoveredRemoveJobButton ? '#1e40af' : '#2563eb'
                        }}
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              )}
              {errors.jobId && <p className="text-[10px]" style={{ color: '#ef4444' }}>{errors.jobId}</p>}

              {/* Jobs List */}
              {!isEditMode && (
                <div className="border rounded-lg" style={{ borderColor: '#e5e7eb' }}>
                  {jobsLoading ? (
                    <div className="p-8 text-center">
                      <div className="inline-block animate-spin rounded-full h-6 w-6 border-b-2" style={{ borderColor: '#2563eb' }}></div>
                      <p className="mt-2 text-xs" style={{ color: '#6b7280' }}>{uiText('Đang tải...', 'Loading...', '読み込み中...')}</p>
                    </div>
                  ) : jobs.length === 0 ? (
                    <div className="p-8 text-center">
                      <Briefcase className="w-8 h-8 mx-auto mb-2" style={{ color: '#9ca3af' }} />
                      <p className="text-xs" style={{ color: '#6b7280' }}>{uiText('Không tìm thấy công việc nào', 'No jobs found', '求人が見つかりません')}</p>
                    </div>
                  ) : (
                    <>
                      <div className="max-h-96 overflow-y-auto">
                        {jobs.map((job, index) => (
                          <button
                            key={job.id}
                            type="button"
                            onClick={() => handleJobSelect(job)}
                            onMouseEnter={() => setHoveredJobCardIndex(index)}
                            onMouseLeave={() => setHoveredJobCardIndex(null)}
                            className="w-full px-4 py-3 text-left border-b last:border-b-0 transition-colors"
                            style={{
                              borderColor: '#e5e7eb',
                              backgroundColor: (formData.jobId === job.id || formData.jobId === job.id.toString())
                                ? '#eff6ff'
                                : (hoveredJobCardIndex === index ? '#f9fafb' : 'transparent'),
                              borderLeft: (formData.jobId === job.id || formData.jobId === job.id.toString())
                                ? '4px solid #2563eb'
                                : 'none'
                            }}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex-1">
                                <div className="text-xs font-semibold mb-1" style={{ color: '#111827' }}>{job.title}</div>
                                <div className="text-[10px] space-y-0.5" style={{ color: '#6b7280' }}>
                                  <div>{uiText('Mã:', 'Code:', 'コード:')} {job.jobCode || job.id}</div>
                                  {job.company?.name || job.companyName ? (
                                    <div className="flex items-center gap-1">
                                      <Building2 className="w-3 h-3" />
                                      {job.company?.name || job.companyName}
                                    </div>
                                  ) : null}
                                  {job.workLocation && (
                                    <div className="flex items-center gap-1">
                                      <MapPin className="w-3 h-3" />
                                      {job.workLocation}
                                    </div>
                                  )}
                                  {job.estimatedSalary && (
                                    <div className="flex items-center gap-1">
                                      <DollarSign className="w-3 h-3" />
                                      {job.estimatedSalary}
                                    </div>
                                  )}
                                </div>
                              </div>
                              {(formData.jobId === job.id || formData.jobId === job.id.toString()) && (
                                <Check className="w-4 h-4 flex-shrink-0" style={{ color: '#2563eb' }} />
                              )}
                            </div>
                          </button>
                        ))}
                      </div>

                      {/* Pagination (cursor-based; no jump to last page) */}
                      {(jobsPagination.currentPage > 1 || jobsPagination.hasNext) && (
                        <div className="px-2 py-2 border-t flex items-center justify-between flex-wrap gap-2" style={{ borderColor: '#e5e7eb', backgroundColor: '#f9fafb' }}>
                          <div className="text-[10px]" style={{ color: '#374151' }}>
                            {uiText('Hiển thị', 'Showing', '表示')} {(jobsPagination.currentPage - 1) * jobsPagination.itemsPerPage + 1}
                            {' '}
                            - {(jobsPagination.currentPage - 1) * jobsPagination.itemsPerPage + jobs.length}
                            {jobsPagination.hasNext ? ' +' : ''}
                          </div>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => loadJobs(1, jobSearch)}
                              disabled={jobsPagination.currentPage === 1 || jobsLoading}
                              onMouseEnter={() => !(jobsPagination.currentPage === 1 || jobsLoading) && setHoveredPaginationButton('first')}
                              onMouseLeave={() => setHoveredPaginationButton(null)}
                              className="w-7 h-7 flex items-center justify-center border rounded-full text-[10px] font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
                              style={{ borderColor: '#d1d5db', backgroundColor: hoveredPaginationButton === 'first' ? '#f3f4f6' : 'transparent' }}
                            >
                              <ChevronsLeft className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const newPage = Math.max(1, jobsPagination.currentPage - 1);
                                loadJobs(newPage, jobSearch);
                              }}
                              disabled={jobsPagination.currentPage === 1 || jobsLoading}
                              onMouseEnter={() => !(jobsPagination.currentPage === 1 || jobsLoading) && setHoveredPaginationButton('prev')}
                              onMouseLeave={() => setHoveredPaginationButton(null)}
                              className="w-7 h-7 flex items-center justify-center border rounded-full text-[10px] font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
                              style={{ borderColor: '#d1d5db', backgroundColor: hoveredPaginationButton === 'prev' ? '#f3f4f6' : 'transparent' }}
                            >
                              <ChevronLeft className="w-3 h-3" />
                            </button>
                            <span className="text-[10px] font-semibold px-1.5" style={{ color: '#374151' }}>
                              Trang {jobsPagination.currentPage}
                            </span>
                            <button
                              type="button"
                              onClick={() => loadJobs(jobsPagination.currentPage + 1, jobSearch)}
                              disabled={!jobsPagination.hasNext || jobsLoading}
                              onMouseEnter={() => jobsPagination.hasNext && !jobsLoading && setHoveredPaginationButton('next')}
                              onMouseLeave={() => setHoveredPaginationButton(null)}
                              className="w-7 h-7 flex items-center justify-center border rounded-full text-[10px] font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
                              style={{ borderColor: '#d1d5db', backgroundColor: hoveredPaginationButton === 'next' ? '#f3f4f6' : 'transparent' }}
                            >
                              <ChevronRight className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Column */}
        <div className="space-y-3">
          {/* Dates */}
          <div className="rounded-lg p-3 border" style={{ backgroundColor: 'white', borderColor: '#e5e7eb' }}>
            <h2 className="text-xs font-bold mb-2 flex items-center gap-1.5 pb-2 border-b" style={{ color: '#111827', borderColor: '#e5e7eb' }}>
              <Calendar className="w-4 h-4" style={{ color: '#2563eb' }} />
              {uiText('Ngày tháng', 'Dates', '日付')}
            </h2>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold mb-2" style={{ color: '#111827' }}>
                  {uiText('Ngày tiến cử', 'Nomination date', '推薦日')} <span style={{ color: '#ef4444' }}>*</span>
                </label>
                <div className="relative">
                  <Calendar className="absolute left-3 top-1/2 transform -translate-y-1/2 w-3.5 h-3.5" style={{ color: '#9ca3af' }} />
                  <input
                    type="date"
                    name="appliedDate"
                    value={formData.appliedDate}
                    onChange={handleInputChange}
                    required
                    className="w-full pl-10 pr-3 py-2 border rounded-lg text-xs"
                    style={{
                      borderColor: '#d1d5db',
                      outline: 'none'
                    }}
                    onFocus={(e) => {
                      e.target.style.borderColor = '#2563eb';
                      e.target.style.boxShadow = '0 0 0 2px rgba(37, 99, 235, 0.5)';
                    }}
                    onBlur={(e) => {
                      e.target.style.borderColor = '#d1d5db';
                      e.target.style.boxShadow = 'none';
                    }}
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-2" style={{ color: '#111827' }}>
                  {uiText('Ngày phỏng vấn (dự kiến)', 'Interview date (expected)', '面接日（予定）')}
                </label>
                <div className="relative">
                  <Calendar className="absolute left-3 top-1/2 transform -translate-y-1/2 w-3.5 h-3.5" style={{ color: '#9ca3af' }} />
                  <input
                    type="date"
                    name="interviewDate"
                    value={formData.interviewDate}
                    onChange={handleInputChange}
                    className="w-full pl-10 pr-3 py-2 border rounded-lg text-xs"
                    style={{
                      borderColor: '#d1d5db',
                      outline: 'none'
                    }}
                    onFocus={(e) => {
                      e.target.style.borderColor = '#2563eb';
                      e.target.style.boxShadow = '0 0 0 2px rgba(37, 99, 235, 0.5)';
                    }}
                    onBlur={(e) => {
                      e.target.style.borderColor = '#d1d5db';
                      e.target.style.boxShadow = 'none';
                    }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Status */}
          <div className="rounded-lg p-3 border" style={{ backgroundColor: 'white', borderColor: '#e5e7eb' }}>
            <h2 className="text-xs font-bold mb-2 flex items-center gap-1.5 pb-2 border-b" style={{ color: '#111827', borderColor: '#e5e7eb' }}>
              <Clock className="w-3.5 h-3.5" style={{ color: '#2563eb' }} />
              {uiText('Trạng thái', 'Status', 'ステータス')}
            </h2>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold mb-2" style={{ color: '#111827' }}>
                  {uiText('Trạng thái đơn tiến cử', 'Nomination status', '推薦ステータス')}
                </label>
                <select
                  key={`status-${nominationStatus}`}
                  value={String(nominationStatus)}
                  onChange={(e) => {
                    e.stopPropagation();
                    const v = parseInt(e.target.value, 10);
                    if (!Number.isNaN(v) && v >= 1 && v <= JOB_APPLICATION_STATUS_MAX) {
                      setNominationStatus(v);
                      setFormData(prev => ({ ...prev, status: v }));
                    }
                  }}
                  className="w-full px-3 py-2 border rounded-lg text-xs"
                  style={{
                    borderColor: '#d1d5db',
                    outline: 'none'
                  }}
                  onFocus={(e) => {
                    e.target.style.borderColor = '#2563eb';
                    e.target.style.boxShadow = '0 0 0 2px rgba(37, 99, 235, 0.5)';
                  }}
                  onBlur={(e) => {
                    e.target.style.borderColor = '#d1d5db';
                    e.target.style.boxShadow = 'none';
                  }}
                >
                  {getJobApplicationStatusOptions().map((opt) => (
                    <option key={opt.value} value={String(opt.value)}>{opt.label}</option>
                  ))}
                </select>
              </div>
              <div className="p-3 rounded-lg border" style={{ backgroundColor: '#f9fafb', borderColor: '#e5e7eb' }}>
                <div className="flex items-center gap-2 text-xs">
                  {getStatusIcon(nominationStatus)}
                  <span className="font-medium" style={{ color: '#374151' }}>
                    {getJobApplicationStatusLabelByLanguage(nominationStatus, language)}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Financial Information */}
          <div className="rounded-lg p-3 border" style={{ backgroundColor: 'white', borderColor: '#e5e7eb' }}>
            <h2 className="text-xs font-bold mb-2 flex items-center gap-1.5 pb-2 border-b" style={{ color: '#111827', borderColor: '#e5e7eb' }}>
              <DollarSign className="w-3.5 h-3.5" style={{ color: '#2563eb' }} />
              {uiText('Thông tin tài chính', 'Financial information', '金額情報')}
            </h2>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold mb-2" style={{ color: '#111827' }}>
                  {uiText('Phí giới thiệu (VNĐ)', 'Referral fee (VND)', '紹介手数料（VND）')}
                </label>
                <div className="relative">
                  <DollarSign className="absolute left-3 top-1/2 transform -translate-y-1/2 w-3.5 h-3.5" style={{ color: '#9ca3af' }} />
                  <input
                    type="number"
                    name="referralFee"
                    value={formData.referralFee}
                    onChange={handleInputChange}
                    placeholder="VD: 500000"
                    className="w-full pl-10 pr-3 py-2 border rounded-lg text-xs"
                    style={{
                      borderColor: '#d1d5db',
                      outline: 'none'
                    }}
                    onFocus={(e) => {
                      e.target.style.borderColor = '#2563eb';
                      e.target.style.boxShadow = '0 0 0 2px rgba(37, 99, 235, 0.5)';
                    }}
                    onBlur={(e) => {
                      e.target.style.borderColor = '#d1d5db';
                      e.target.style.boxShadow = 'none';
                    }}
                  />
                </div>
                {formData.referralFee && (
                  <p className="mt-1 text-[10px]" style={{ color: '#6b7280' }}>
                    {Number(formData.referralFee).toLocaleString('vi-VN')} VNĐ
                  </p>
                )}
              </div>
              <div>
                <label className="block text-xs font-semibold mb-2" style={{ color: '#111827' }}>
                  {uiText('Lương (ước tính)', 'Salary (estimated)', '給与（想定）')}
                </label>
                  <div>
                    <input
                      type="number"
                      name="yearlySalary"
                      value={formData.yearlySalary}
                      onChange={handleInputChange}
                      placeholder={uiText('VD: 800 (万円/năm)', 'E.g.: 800 (万円/year)', '例: 800（万円/年）')}
                      className="w-full px-3 py-2 border rounded-lg text-xs"
                      style={{
                        borderColor: '#d1d5db',
                        outline: 'none'
                      }}
                      onFocus={(e) => {
                        e.target.style.borderColor = '#2563eb';
                        e.target.style.boxShadow = '0 0 0 2px rgba(37, 99, 235, 0.5)';
                      }}
                      onBlur={(e) => {
                        e.target.style.borderColor = '#d1d5db';
                        e.target.style.boxShadow = 'none';
                      }}
                    />
                  </div>
              </div>
            </div>
          </div>

          {/* Notes */}
          <div className="rounded-lg p-3 border" style={{ backgroundColor: 'white', borderColor: '#e5e7eb' }}>
            <h2 className="text-xs font-bold mb-2 flex items-center gap-1.5 pb-2 border-b" style={{ color: '#111827', borderColor: '#e5e7eb' }}>
              <FileText className="w-3.5 h-3.5" style={{ color: '#2563eb' }} />
              {uiText('Ghi chú', 'Notes', '備考')}
            </h2>
            <div>
              <label className="block text-xs font-semibold mb-2" style={{ color: '#111827' }}>
                {uiText('Ghi chú nội bộ', 'Internal notes', '社内メモ')}
              </label>
              <textarea
                name="notes"
                value={formData.notes}
                onChange={handleInputChange}
                placeholder={uiText('Nhập ghi chú về đơn tiến cử này...', 'Enter notes about this nomination...', 'この推薦に関するメモを入力...')}
                rows="4"
                className="w-full px-3 py-2 border rounded-lg text-xs resize-none"
                style={{
                  borderColor: '#d1d5db',
                  outline: 'none'
                }}
                onFocus={(e) => {
                  e.target.style.borderColor = '#2563eb';
                  e.target.style.boxShadow = '0 0 0 2px rgba(37, 99, 235, 0.5)';
                }}
                onBlur={(e) => {
                  e.target.style.borderColor = '#d1d5db';
                  e.target.style.boxShadow = 'none';
                }}
              />
            </div>
          </div>
        </div>
      </form>

        {/* Action Buttons */}
        <div className="rounded-lg border p-3 flex items-center justify-end gap-2" style={{ backgroundColor: 'white', borderColor: '#e5e7eb' }}>
          <button
            type="button"
            onClick={handleCancel}
            onMouseEnter={() => setHoveredCancelButton(true)}
            onMouseLeave={() => setHoveredCancelButton(false)}
            className="px-3 py-1.5 rounded-full text-[11px] sm:text-xs font-semibold transition-colors flex items-center gap-1.5"
            style={{ backgroundColor: hoveredCancelButton ? '#e5e7eb' : '#f3f4f6', color: '#374151' }}
          >
            <X className="w-3.5 h-3.5" />
            {uiText('Hủy', 'Cancel', 'キャンセル')}
          </button>
          <button
            type="submit"
            onClick={handleSubmit}
            disabled={loading}
            onMouseEnter={() => !loading && setHoveredSaveButton(true)}
            onMouseLeave={() => setHoveredSaveButton(false)}
            className="px-3 py-1.5 rounded-full text-[11px] sm:text-xs font-semibold transition-colors flex items-center gap-1.5"
            style={{
              backgroundColor: loading ? '#93c5fd' : (hoveredSaveButton ? '#1d4ed8' : '#2563eb'),
              color: 'white',
              opacity: loading ? 0.5 : 1,
              cursor: loading ? 'not-allowed' : 'pointer'
            }}
          >
            <Save className="w-3.5 h-3.5" />
            {loading ? uiText('Đang lưu...', 'Saving...', '保存中...') : uiText('Lưu đơn tiến cử', 'Save nomination', '推薦を保存')}
          </button>
        </div>
      </div>
    </div>
  );
};

export default AdminAddNominationPage;

