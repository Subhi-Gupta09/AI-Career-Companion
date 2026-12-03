RAG Internship Matching System – Test Results

1. Testing Overview

The system was tested using 8 different candidate profiles to evaluate internship matching performance.

Each candidate profile was searched against the 10 internships stored in the FAISS Vector Database.

The system retrieved the Top 5 matching internships with similarity scores.

2. Test Scenarios

Test No.| Candidate Profile| Domain
1| Backend Developer| Python Backend
2| Data Analyst| Data Analysis
3| Machine Learning| AI/ML
4| Generative AI| GenAI and RAG
5| Frontend Developer| Web Development
6| Full Stack Developer| Full Stack
7| Data Science| Data Science
8| SQL Analyst| Database and SQL

3. Actual Resume Upload Test

Candidate: Rahul Sharma

Resume: resume 5.pdf

Resume Parsing: Successful

Top 5 Retrieved Internships:

Internship| Company| Similarity Score
Python Developer Intern| CodeTech| 0.7544
Python Backend Developer Intern| Tech Solutions| 0.6916
Data Science Intern| DataWorks| 0.6642
Java Developer Intern| Software Hub| 0.5730
Python AI Intern| Smart AI| 0.5636

4. AI-Based Match Explanation

Gemini AI generated explanations for the retrieved internships.

The response included:

- Why the internship matched the candidate.
- Matching skills.
- Missing skills.

5. Testing Conclusion

The system successfully processed the uploaded resume, extracted candidate information, searched the FAISS Vector Database, retrieved the Top 5 relevant internships, and generated AI-based match explanations.

The system was also tested with 8 different candidate profiles covering multiple technical domains.

Note: The internship dataset contains sample records created for project testing. Similarity scores indicate semantic similarity and are not placement probabilities.