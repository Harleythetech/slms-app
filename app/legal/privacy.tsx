import { LegalDocument } from '@/components/screens/LegalDocument';

export default function PrivacyPolicy() {
  return (
    <LegalDocument
      title="Privacy Policy"
      updated="December 13, 2026"
      intro="This Privacy Policy explains how International State College of the Philippines (ISCP) collects, uses and protects personal information in the Student Learning Management System (SLMS). We process personal data in accordance with the Philippine Data Privacy Act of 2012 (Republic Act No. 10173) and its implementing rules."
      sections={[
        {
          heading: '1. Scope',
          paragraphs: [
            'This policy covers the SLMS web application, the Android app and the supporting database and authentication services. It does not cover third-party websites you may reach through links in the portal.',
          ],
        },
        {
          heading: '2. Information We Collect',
          paragraphs: [
            'Account and identity data: name, institutional email address, student number, program, year level, section, department, phone number, address, birthdate and gender, as supplied during registration or by the Registrar.',
            'Academic data: course enrolments, assessment submissions, scores, grades, progress and feedback.',
            'Authentication data: hashed credentials and session tokens managed by our authentication provider. If you sign in with Google, we receive your name, email address and basic profile identifier from Google; we do not receive your Google password.',
            'Technical data: device type, browser, approximate region derived from your IP address, and error logs used to keep the service secure and reliable.',
          ],
        },
        {
          heading: '3. How We Use Your Information',
          paragraphs: [
            'To create and secure your account, authenticate you and route you to the correct portal.',
            'To deliver academic functions such as enrolment, assessment submission, grading, progress tracking and announcements.',
            'To communicate service messages, respond to support requests and investigate misuse.',
            'To produce aggregated, de-identified statistics for institutional planning and accreditation.',
          ],
        },
        {
          heading: '4. Legal Basis',
          paragraphs: [
            'We process academic and account data to perform our contract with you as an enrolled student or employee, to comply with legal and accreditation obligations, and for the legitimate interests of the institution in operating its academic systems.',
            'Where consent is required, for example for optional notifications, you may withdraw it at any time in Settings without affecting your access to the portal.',
          ],
        },
        {
          heading: '5. Sharing and Disclosure',
          paragraphs: [
            'Your information is available to ISCP faculty and authorised staff who need it to deliver instruction, grade work or administer your record.',
            'We use service providers for cloud hosting, database and authentication (Supabase), web hosting (Vercel), and optional Google sign-in. These providers process data on our instructions and under contractual confidentiality and security obligations.',
            'We do not sell personal information. We may disclose data where required by law, court order, or to protect the safety and rights of students and staff.',
          ],
        },
        {
          heading: '6. Retention',
          paragraphs: [
            'Academic records are retained in line with ISCP records-retention policy and applicable regulations. Account and technical logs are kept only as long as needed for security, audit and operational purposes, after which they are deleted or anonymised.',
          ],
        },
        {
          heading: '7. Security',
          paragraphs: [
            'We use encrypted connections, role-based access control, row-level security in the database and least-privilege service accounts. Access to personal data is limited to authorised personnel.',
            'No system is completely secure. If a personal data breach affects you, we will notify you and the National Privacy Commission as required by law.',
          ],
        },
        {
          heading: '8. Your Rights',
          paragraphs: [
            'Subject to applicable law, you have the right to be informed, to object, to access, to correct, to erase or block, to damages, and to data portability.',
            'To exercise these rights, contact the ISCP Data Protection Officer. We may need to verify your identity before acting on a request. You also have the right to lodge a complaint with the National Privacy Commission.',
          ],
        },
        {
          heading: '9. Students Below the Age of Majority',
          paragraphs: [
            'Applicants and students who are minors should provide information with the knowledge and consent of a parent or guardian. Where required, we will seek guardian consent before processing sensitive information.',
          ],
        },
        {
          heading: '10. Cookies and Local Storage',
          paragraphs: [
            'The web build stores your session token and interface preferences (such as theme and notification toggles) in your browser storage. These are required for sign-in and to remember your settings. You can clear them through your browser, which will sign you out.',
          ],
        },
        {
          heading: '11. International Transfers',
          paragraphs: [
            "Our cloud providers may store data in data centres outside the Philippines. Where this happens, we rely on contractual safeguards and the provider's security commitments to protect your information.",
          ],
        },
        {
          heading: '12. Changes to This Policy',
          paragraphs: [
            'We may update this policy to reflect changes in our practices or the law. The "Last updated" date shows the current version. Material changes will be announced in the portal.',
          ],
        },
        {
          heading: '13. Contact',
          paragraphs: [
            'For privacy questions or requests, contact the ISCP Data Protection Officer at privacy@iscp.edu.ph. For general technical support, contact support@iscp.edu.ph.',
          ],
        },
      ]}
    />
  );
}
