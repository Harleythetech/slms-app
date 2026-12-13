import { LegalDocument } from '@/components/screens/LegalDocument';

export default function TermsOfService() {
  return (
    <LegalDocument
      title="Terms of Service"
      updated="December 13, 2026"
      intro="These Terms of Service govern your use of the ISCP Student Learning Management System (SLMS), including the web application, the Android app and any related services. By signing in or creating an account, you confirm that you have read, understood and accepted these terms."
      sections={[
        {
          heading: '1. Acceptance of Terms',
          paragraphs: [
            'Access to the SLMS is provided by International State College of the Philippines (ISCP) for enrolled students, faculty and authorised administrative staff. If you do not agree with these terms, do not use the service.',
            'Your continued use of the portal after an update to these terms constitutes acceptance of the revised terms.',
          ],
        },
        {
          heading: '2. Eligibility and Accounts',
          paragraphs: [
            'You must use the account issued to you and the institutional email address on record. Accounts are personal and may not be shared, sold or transferred.',
            'When you register as an applicant or existing student, the information you provide must be accurate and complete. Supplying false information, or attempting to claim a student record that is not yours, may result in rejection or disciplinary action.',
            'You are responsible for keeping your password confidential and for all activity that occurs under your account. Report any suspected unauthorised access to the ICT Office immediately.',
          ],
        },
        {
          heading: '3. Acceptable Use',
          paragraphs: [
            'You agree to use the SLMS only for legitimate academic and institutional purposes. You must not attempt to access data, accounts or systems that you are not authorised to use.',
            'Prohibited activities include uploading malware, interfering with the availability of the service, scraping data, reverse engineering security controls, or using the portal to harass, threaten or discriminate against others.',
          ],
        },
        {
          heading: '4. Academic Integrity',
          paragraphs: [
            'The SLMS may be used to submit assessments, view grades and receive feedback. All work you submit must be your own or properly attributed as required by your instructor.',
            'Sharing assessment content, impersonating another student, or tampering with submissions or grades is a violation of the ISCP academic integrity policy and may be referred for disciplinary action.',
          ],
        },
        {
          heading: '5. Submitted Content',
          paragraphs: [
            'You retain ownership of the work you upload. By submitting it, you grant ISCP a non-exclusive licence to store, review, grade and retain the material for academic and accreditation purposes.',
            'Do not upload content that infringes copyright or privacy rights, or that contains sensitive personal information unrelated to your coursework.',
          ],
        },
        {
          heading: '6. Grades and Academic Records',
          paragraphs: [
            'Grades and progress shown in the portal are for convenience and may lag behind official records. The official transcript and records maintained by the Registrar remain the authoritative source.',
            'If you believe a grade is incorrect, contact your instructor or the Registrar through official channels. Do not attempt to alter records directly.',
          ],
        },
        {
          heading: '7. Availability and Changes',
          paragraphs: [
            'The service is provided on an "as available" basis. ISCP may perform maintenance, modify features or suspend access without prior notice. We do not guarantee uninterrupted or error-free operation.',
            'Features marked as experimental may change or be withdrawn.',
          ],
        },
        {
          heading: '8. Suspension and Termination',
          paragraphs: [
            'ISCP may suspend or terminate access if these terms are violated, if your enrolment ends, or if required by law or institutional policy. Where appropriate, we will notify you using the contact details on record.',
          ],
        },
        {
          heading: '9. Disclaimers and Limitation of Liability',
          paragraphs: [
            'To the extent permitted by law, ISCP is not liable for indirect, incidental or consequential losses arising from your use of the SLMS, including loss of data caused by factors outside our reasonable control.',
            'Nothing in these terms limits liability that cannot be excluded under Philippine law.',
          ],
        },
        {
          heading: '10. Changes to These Terms',
          paragraphs: [
            'We may update these terms to reflect changes in the service, institutional policy or applicable law. The "Last updated" date above shows when the current version took effect. Material changes will be announced in the portal.',
          ],
        },
        {
          heading: '11. Contact',
          paragraphs: [
            'Questions about these terms may be directed to the ISCP ICT Office at support@iscp.edu.ph or to the Office of the Registrar for academic matters.',
          ],
        },
      ]}
    />
  );
}
