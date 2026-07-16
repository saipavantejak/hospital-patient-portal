import React, { useState, useEffect, useRef } from 'react';
import './App.css';

interface Document {
  id: string;
  title: string;
  date: string;
  content: string;
  type: 'lab' | 'summary' | 'note';
}

interface Patient {
  id: string;
  name: string;
  dob: string;
  email: string;
  phone: string;
  documents: Document[];
}

interface Message {
  id: string;
  text: string;
  isUser: boolean;
  timestamp: Date;
}

const mockPatients: Patient[] = [
  {
    id: 'P001',
    name: 'John Doe',
    dob: '1985-03-15',
    email: 'john.doe@example.com',
    phone: '(555) 123-4567',
    documents: [
      {
        id: 'doc1',
        title: 'Blood Test Results',
        date: '2026-06-10',
        type: 'lab',
        content: 'Hemoglobin: 14.2 g/dL (Normal). Cholesterol: 185 mg/dL (Borderline). Glucose: 92 mg/dL (Normal). No critical findings.'
      },
      {
        id: 'doc2',
        title: 'Discharge Summary - June 2026',
        date: '2026-06-12',
        type: 'summary',
        content: 'Admitted for chest pain. Cardiac enzymes normal. Diagnosed with GERD. Prescribed Omeprazole 20mg daily. Follow up with PCP in 2 weeks.'
      }
    ]
  },
  {
    id: 'P002',
    name: 'Sarah Chen',
    dob: '1992-11-22',
    email: 'sarah.chen@example.com',
    phone: '(555) 987-6543',
    documents: [
      {
        id: 'doc3',
        title: 'Annual Physical',
        date: '2026-05-28',
        type: 'note',
        content: 'BP 118/76. Weight stable. Recommended continued exercise and balanced diet. Next mammogram in 12 months.'
      }
    ]
  }
];

const PatientPortal: React.FC = () => {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [loginInput, setLoginInput] = useState('');
  const [currentPatient, setCurrentPatient] = useState<Patient | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputMessage, setInputMessage] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  /** Only nudge toward a clinician when the topic is clinical, urgent, or outside records. */
  const needsClinicianFollowUp = (query: string): boolean => {
    const q = query.toLowerCase();
    return (
      /\b(diagnos|do i have|am i sick|risk of|could it be|treatment|cure|urgent|emergency|what is wrong|pain management|prescribe|dose change|medication change|worsen|getting worse|chest pain|shortness of breath|can't breathe|severe)\b/.test(
        q
      ) ||
      /\b(should i (stop|start|change|take|double|skip))\b/.test(q)
    );
  };

  const getMedicineInfo = (medicineName: string): string => {
    const info: Record<string, string> = {
      omeprazole:
        'Looking at your records, you were prescribed Omeprazole 20mg daily. It is commonly used to lower stomach acid and help with reflux or GERD. Your discharge notes say to take it as directed and follow up with your primary care doctor in two weeks.',
      aspirin:
        'I do not see aspirin listed on your current prescriptions in this portal. If someone recommended it, your care team is the best place to confirm whether it is right for you.'
    };
    return (
      info[medicineName.toLowerCase()] ||
      'I can walk you through what is listed on your chart for medications. I do not see a match for that name in your current records. Want me to pull up what is on file?'
    );
  };

  const getNextAppointment = (): string => {
    return 'Your next appointment is July 25, 2026 at 10:00 AM with Dr. Michael Rivera. Need help finding an earlier slot or checking his openings? Just ask.';
  };

  const getDoctorAvailability = (doctorName: string): string => {
    return `${doctorName} has openings on July 22 and July 28, 2026. Want me to walk you through booking one of those?`;
  };

  const routeToSpecialist = (symptom: string): string => {
    const mappings: Record<string, string> = {
      'chest pain': 'Cardiology',
      headache: 'Neurology',
      'shortness of breath': 'Pulmonology',
      fatigue: 'Internal Medicine'
    };
    const dept = mappings[symptom.toLowerCase()] || 'Primary Care';
    return `For ${symptom}, patients are often directed to ${dept}. I can help you check appointment times, but your care team should decide if that referral is the right next step.`;
  };

  const isClinicalDecisionQuery = (query: string): boolean => {
    const lowerQuery = query.toLowerCase().trim();
    if (!lowerQuery) return false;

    // Block genuine clinical judgment requests, not everyday "should I book" style questions.
    const clinicalPatterns = [
      /\b(diagnos(e|is|ed)?|do i have|am i sick|risk of|could it be|cure me|what is wrong with me)\b/,
      /\b(prescribe|dose change|medication change|change my dose|stop (taking|my)|double (my )?dose)\b/,
      /\b(emergency|urgent care|am i having a heart attack|stroke)\b/,
      /\b(pain management plan|treat(ment)? for|how do i cure)\b/
    ];

    return clinicalPatterns.some((pattern) => pattern.test(lowerQuery));
  };

  const retrieveRelevantDocs = (query: string, documents: Document[]): Document[] => {
    const queryWords = query.toLowerCase().match(/\w+/g) || [];
    const stopWords = new Set(['the', 'and', 'for', 'about', 'what', 'when', 'with', 'your', 'have', 'from', 'this', 'that', 'my']);
    return documents.filter((doc) => {
      const text = `${doc.title} ${doc.content}`.toLowerCase();
      return queryWords.some((word) => word.length > 2 && !stopWords.has(word) && text.includes(word));
    });
  };

  const summarizeDocument = (doc: Document) => `${doc.title} (${doc.date})\n${doc.content}`;

  const generateAIResponse = (userMessage: string): string => {
    if (!currentPatient) return 'Please sign in first so I can pull up your records.';

    const lowerMsg = userMessage.toLowerCase().trim();

    // Greetings
    if (/^(hi|hello|hey|good (morning|afternoon|evening)|howdy)\b/.test(lowerMsg)) {
      return `Hey ${currentPatient.name.split(' ')[0]}! What can I help you with today? Lab results, appointments, meds, whatever is on your chart.`;
    }

    // Thanks
    if (/^(thanks|thank you|thx|appreciate it)\b/.test(lowerMsg)) {
      return "You're welcome! Anything else you want to look at?";
    }

    // Help / capabilities
    if (/\b(what can you do|help me|how do you work|what do you know)\b/.test(lowerMsg)) {
      return 'I can pull up your lab results, visit summaries, meds listed on your chart, and appointment times. I stick to what is in your records. I am not a substitute for medical advice, so for anything clinical your doctor is the right person.';
    }

    // Clinical / safety boundary: only here do we strongly redirect to a clinician
    if (isClinicalDecisionQuery(userMessage)) {
      return "That is something your doctor or care team should answer, not me. I can pull details from your chart (labs, notes, meds, appointments) to help you prepare for that conversation. Want me to open one of those?";
    }

    // Appointments
    if (/\b(appointment|schedule|visit|when is my next)\b/.test(lowerMsg)) {
      return getNextAppointment();
    }

    // Doctor availability / booking
    if (/\b(available|availability|openings?|book|reschedul)\b/.test(lowerMsg)) {
      return getDoctorAvailability('Dr. Michael Rivera');
    }

    // Medications
    if (/\b(medicine|medication|meds?|omeprazole|aspirin|prescription|pill)\b/.test(lowerMsg)) {
      if (lowerMsg.includes('omeprazole')) return getMedicineInfo('omeprazole');
      if (lowerMsg.includes('aspirin')) return getMedicineInfo('aspirin');

      const medDoc = currentPatient.documents.find((d) =>
        /prescribed|medication|omeprazole|aspirin|mg/i.test(d.content)
      );
      if (medDoc) {
        return `Here is what shows up about meds in your records:\n\n${medDoc.title} (${medDoc.date})\n${medDoc.content}\n\nWant details on a specific medicine?`;
      }
      return getMedicineInfo('medication');
    }

    // Specialists / referrals
    if (/\b(specialist|referral|cardiology|neurology|pulmonology)\b/.test(lowerMsg)) {
      const symptom = lowerMsg.includes('chest pain')
        ? 'chest pain'
        : lowerMsg.includes('headache')
          ? 'headache'
          : lowerMsg.includes('shortness of breath')
            ? 'shortness of breath'
            : lowerMsg.includes('fatigue')
              ? 'fatigue'
              : 'that concern';
      return routeToSpecialist(symptom);
    }

    // Lab / blood test plain-language help
    if (/\b(lab|blood|hemoglobin|cholesterol|glucose|test result)\b/.test(lowerMsg)) {
      const labDoc = currentPatient.documents.find((d) => d.type === 'lab');
      if (labDoc) {
        return `Here is what your ${labDoc.title} from ${labDoc.date} says:\n\n${labDoc.content}\n\nIn plain terms, hemoglobin and glucose look normal, and cholesterol is borderline. If you want someone to interpret what that means for you personally, your doctor can walk through it.`;
      }
    }

    // Record search
    const relevantDocs = retrieveRelevantDocs(userMessage, currentPatient.documents);
    if (relevantDocs.length > 0) {
      const docSummary = relevantDocs.map(summarizeDocument).join('\n\n');
      const base = `I found this in your records:\n\n${docSummary}`;
      if (needsClinicianFollowUp(userMessage)) {
        return `${base}\n\nIf this is about symptoms that are new or worrying, check in with your care team.`;
      }
      return `${base}\n\nWant me to dig into any of that?`;
    }

    return "Hmm, I am not sure I have that on your chart. I can help with lab results, visit summaries, medications, or appointment times. Try asking about one of those, or tell me which record you want to look at.";
  };

  const sendMessage = async () => {
    if (!inputMessage.trim() || !currentPatient) return;

    const userMsg: Message = {
      id: Date.now().toString(),
      text: inputMessage.trim(),
      isUser: true,
      timestamp: new Date()
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputMessage('');
    setIsTyping(true);

    const delay = 450 + Math.min(userMsg.text.length * 12, 700);
    setTimeout(() => {
      const aiText = generateAIResponse(userMsg.text);
      const aiMsg: Message = {
        id: `${Date.now()}-response`,
        text: aiText,
        isUser: false,
        timestamp: new Date()
      };
      setMessages((prev) => [...prev, aiMsg]);
      setIsTyping(false);
    }, delay);
  };

  const handleLogin = () => {
    const inputLower = loginInput.toLowerCase().trim();
    const matchedPatient = mockPatients.find(
      (patient) =>
        patient.email.toLowerCase() === inputLower ||
        patient.phone.replace(/\D/g, '') === inputLower.replace(/\D/g, '')
    );

    if (matchedPatient) {
      setCurrentPatient(matchedPatient);
      setIsLoggedIn(true);
      setMessages([
        {
          id: 'welcome',
          text: `Hey ${matchedPatient.name.split(' ')[0]}, good to see you. I can pull up your labs, visit notes, meds, or appointments. What do you want to check first?`,
          isUser: false,
          timestamp: new Date()
        }
      ]);
      setLoginInput('');
    } else {
      alert('No patient found with that email or phone. Try: john.doe@example.com or (555) 123-4567');
    }
  };

  const handleChatKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') sendMessage();
  };

  const handleLoginKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') handleLogin();
  };

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  if (!isLoggedIn) {
    return (
      <div className="app-shell login-shell">
        <div className="login-card">
          <div className="login-brand">
            <div className="brand-icon">🏥</div>
            <div>
              <h1>CareConnect Portal</h1>
              <p>Secure, patient-first access to your health information.</p>
            </div>
          </div>

          <div className="login-form">
            <label htmlFor="loginInput">Email or phone number</label>
            <input
              id="loginInput"
              value={loginInput}
              onChange={(e) => setLoginInput(e.target.value)}
              onKeyDown={handleLoginKeyDown}
              placeholder="john.doe@example.com or (555) 123-4567"
            />
            <button onClick={handleLogin}>Sign in securely</button>
          </div>

          <div className="login-footnote">
            Demo access: <strong>john.doe@example.com</strong>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="app-shell portal-shell">
      <header className="portal-header">
        <div className="portal-brand">
          <div className="brand-icon">🏥</div>
          <div>
            <p className="eyebrow">Patient Portal</p>
            <h1>CareConnect</h1>
          </div>
        </div>

        <div className="portal-meta">
          <div className="meta-info">
            <p className="meta-label">Signed in as</p>
            <p className="meta-value">{currentPatient?.name}</p>
            <p className="meta-subtitle">{currentPatient?.email}</p>
          </div>
          <button
            className="sign-out"
            onClick={() => {
              setIsLoggedIn(false);
              setCurrentPatient(null);
              setMessages([]);
            }}
          >
            Sign out
          </button>
        </div>
      </header>

      <main className="portal-content">
        <section className="patient-panel">
          <div className="section-header">
            <div>
              <p className="eyebrow">Health record overview</p>
              <h2>Your summary</h2>
            </div>
            <span className="status-chip">Guardrails active</span>
          </div>

          <div className="patient-card">
            <div>
              <p className="card-label">Patient ID</p>
              <p className="card-value">{currentPatient?.id}</p>
            </div>
            <div>
              <p className="card-label">Date of birth</p>
              <p className="card-value">{currentPatient?.dob}</p>
            </div>
            <div>
              <p className="card-label">Phone</p>
              <p className="card-value">{currentPatient?.phone}</p>
            </div>
          </div>

          <div className="patient-documents">
            {currentPatient?.documents.map((doc) => (
              <article key={doc.id} className="record-card">
                <div className="record-header">
                  <div>
                    <h3>{doc.title}</h3>
                    <p>{doc.date}</p>
                  </div>
                  <span className={`record-badge record-${doc.type}`}>{doc.type}</span>
                </div>
                <p>{doc.content}</p>
              </article>
            ))}
          </div>
        </section>

        <aside className="assistant-panel">
          <div className="assistant-header">
            <div>
              <p className="eyebrow">AI Health Assistant</p>
              <h2>Ask about your records</h2>
            </div>
            <p className="assistant-note">I stick to your chart: records, appointments, and meds on file.</p>
          </div>

          <div className="chat-window">
            {messages.map((msg) => (
              <div key={msg.id} className={`message-row ${msg.isUser ? 'user-message' : 'assistant-message'}`}>
                <div className={`message-bubble ${msg.isUser ? 'message-user' : 'message-assistant'}`}>
                  <p>{msg.text}</p>
                </div>
              </div>
            ))}
            {isTyping && (
              <div className="typing-indicator">
                <span />
                <span />
                <span />
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          <div className="chat-input-row">
            <input
              type="text"
              value={inputMessage}
              onChange={(e) => setInputMessage(e.target.value)}
              onKeyDown={handleChatKeyDown}
              placeholder="e.g. When is my next appointment? What about my cholesterol?"
            />
            <button onClick={sendMessage} disabled={!inputMessage.trim()}>
              Send
            </button>
          </div>

          <div className="assistant-guidance">
            <p>Tip: ask about the notes on the left, your schedule, or meds. For diagnosis or treatment decisions, talk with your care team.</p>
          </div>
        </aside>
      </main>
    </div>
  );
};

export default PatientPortal;
