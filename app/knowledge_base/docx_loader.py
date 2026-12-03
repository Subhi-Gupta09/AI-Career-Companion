from docx import Document

def load_docx(file_path):
    document = Document(file_path)

    text = ""

    for paragraph in document.paragraphs:
        text += paragraph.text + "\n"

    return text
if __name__ == "__main__":
    file_path = "app/knowledge_base/AI_Career_Companion_Product_Knowledge_Document(1).docx"

    content = load_docx(file_path)

    print(content)