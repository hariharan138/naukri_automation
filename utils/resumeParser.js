const fs = require('fs');
const { fromPath } = require('pdf2pic');
const { createWorker } = require('tesseract.js');
const path = require('path');

class ResumeParser {
    constructor(resumePath) {
        this.resumePath = resumePath;
        this.tempImagePath = null;
    }

    async parse() {
        const worker = await createWorker();
        try {
            // Convert PDF to image
            const options = {
                density: 100,
                saveFilename: 'temp_resume',
                savePath: path.join(__dirname, '..'),
                format: 'jpg',
                width: 1000,
                height: 1500
            };

            const convert = fromPath(this.resumePath, options);
            const converted = await convert(1); // Convert first page
            this.tempImagePath = converted?.path;
            if (!this.tempImagePath) {
                throw new Error('Failed to convert resume PDF to image');
            }

            await worker.loadLanguage('eng');
            await worker.initialize('eng');

            // Extract text using OCR
            const { data: { text } } = await worker.recognize(this.tempImagePath);
            
            // Parse the extracted text
            return this.extractInfo(text);
        } catch (error) {
            console.error('Error parsing resume:', error);
            return this.getDefaultInfo();
        } finally {
            // Clean up temporary files
            if (this.tempImagePath && fs.existsSync(this.tempImagePath)) {
                fs.unlinkSync(this.tempImagePath);
            }
            await worker.terminate();
        }
    }

    extractInfo(text) {
        const lines = text.split('\n').filter(line => line.trim() !== '');
        
        // Extract basic information (this is a simple example - you might need to adjust based on your resume format)
        const email = this.extractByPattern(text, /[a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,4}/);
        const phone = this.extractByPattern(text, /(\+\d{1,3}[- ]?)?\d{10}/);
        
        // Extract skills (customize based on your skills section)
        const skillsSection = this.extractSection(text, 'SKILLS', 'EXPERIENCE') || 
                            this.extractSection(text, 'TECHNICAL SKILLS', 'EXPERIENCE') ||
                            '';
        const skills = this.extractSkills(skillsSection);
        
        // Extract experience
        const experienceSection = this.extractSection(text, 'EXPERIENCE', 'EDUCATION') || 
                                 this.extractSection(text, 'WORK EXPERIENCE', 'EDUCATION') ||
                                 '';
        const experience = this.extractExperience(experienceSection);

        return {
            email: email || '',
            phone: phone || '',
            skills: skills.length > 0 ? skills : ['JavaScript', 'Node.js', 'React', 'MongoDB'],
            experience: experience || 1, // Default to 1 year if not found
            currentCompany: this.extractCurrentCompany(experienceSection) || 'Current Company',
            currentRole: this.extractCurrentRole(experienceSection) || 'Fullstack Developer',
            education: this.extractEducation(text) || 'B.Tech in Computer Science'
        };
    }

    extractByPattern(text, pattern) {
        const match = text.match(pattern);
        return match ? match[0] : null;
    }

    extractSection(text, startMarker, endMarker) {
        const start = text.indexOf(startMarker);
        if (start === -1) return null;
        
        const end = text.indexOf(endMarker, start + startMarker.length);
        return end !== -1 
            ? text.substring(start + startMarker.length, end).trim()
            : text.substring(start + startMarker.length).trim();
    }

    extractSkills(skillsText) {
        if (!skillsText) return [];
        // Split by common delimiters and clean up
        return skillsText
            .split(/[,/\n•-]/)
            .map(skill => skill.trim())
            .filter(skill => skill.length > 1 && !skill.match(/^[0-9\.\-]+$/));
    }

    extractExperience(experienceText) {
        if (!experienceText) return 1; // Default to 1 year
        
        // Look for years of experience (e.g., "2 years", "2+ years", "2yrs")
        const yearMatch = experienceText.match(/(\d+\+?)\s*(?:years?|yrs?)/i);
        if (yearMatch) {
            return parseInt(yearMatch[1], 10);
        }
        
        // Count number of positions as a fallback
        const positionCount = (experienceText.match(/\d{4}\s*[-–]\s*(?:Present|\d{4})/g) || []).length;
        return Math.max(1, positionCount);
    }

    extractCurrentCompany(experienceText) {
        if (!experienceText) return '';
        // Try to extract the most recent company
        const firstExperience = experienceText.split('\n')[0];
        return firstExperience.split('•')[0].trim() || '';
    }

    extractCurrentRole(experienceText) {
        if (!experienceText) return '';
        // Try to extract the most recent role
        const lines = experienceText.split('\n');
        for (const line of lines) {
            if (line.match(/developer|engineer|specialist|analyst/i)) {
                return line.trim();
            }
        }
        return '';
    }

    extractEducation(educationText) {
        if (!educationText) return '';
        const educationSection = this.extractSection(educationText, 'EDUCATION', 'SKILLS') ||
                              this.extractSection(educationText, 'EDUCATION', 'CERTIFICATIONS') ||
                              '';
        return educationSection.split('\n')[0] || '';
    }

    getDefaultInfo() {
        return {
            email: '',
            phone: '',
            skills: ['JavaScript', 'Node.js', 'React', 'MongoDB'],
            experience: 1,
            currentCompany: 'Current Company',
            currentRole: 'Fullstack Developer',
            education: 'B.Tech in Computer Science'
        };
    }
}

module.exports = ResumeParser;
