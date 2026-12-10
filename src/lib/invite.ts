export const inviteLink = (token: string, email: string) => `${location.origin}/login?invite=${token}&email=${encodeURIComponent(email)}`
export const inviteSubject = (org: string) => `You're invited to ${org} on MyTechZ CRM`
export const inviteMessage = (org: string, email: string, link: string) =>
  `Hi,\n\nYou're invited to join ${org} on MyTechZ CRM.\n\nOpen this link and sign up with ${email}:\n${link}\n\nThe link expires in 7 days.`
export const mailtoLink = (org: string, email: string, link: string) =>
  `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(inviteSubject(org))}&body=${encodeURIComponent(inviteMessage(org, email, link))}`
