'use client';

import { useState, ChangeEvent } from 'react';

interface ImageUploaderProps {
  onGenerationComplete: (modelUrl: string) => void;
}

export const ImageUploader = ({ onGenerationComplete }: ImageUploaderProps) => {
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string>('No file selected');
  const [isGenerating, setIsGenerating] = useState<boolean>(false);

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setSelectedImage(reader.result as string);
      };
      reader.readAsDataURL(file);
      setFileName(file.name);
    }
  };

  const handleGenerateClick = async () => {
    if (!selectedImage) return;

    console.log('Starting 3D model generation for:', fileName);
    setIsGenerating(true);

    try {
      const response = await fetch('/api/generate', { method: 'POST' });
      if (!response.ok) {
        throw new Error('API call failed');
      }
      const data = await response.json();
      console.log('Generation complete. Model URL:', data.modelUrl);
      onGenerationComplete(data.modelUrl);
    } catch (error) {
      console.error('Error during model generation:', error);
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="absolute top-5 left-5 bg-gray-800 bg-opacity-80 backdrop-blur-sm p-6 rounded-lg shadow-2xl w-96 text-white font-sans">
      <h2 className="text-2xl font-bold mb-4">Upload Image</h2>
      <div className="border-2 border-dashed border-gray-500 rounded-lg p-4 text-center">
        <label htmlFor="file-upload" className="cursor-pointer block">
          <p className="text-gray-400">{fileName}</p>
          <span className="mt-2 inline-block bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded-md transition-colors">
            Choose a file
          </span>
        </label>
        <input id="file-upload" type="file" accept="image/*" className="hidden" onChange={handleFileChange} />
      </div>
      {selectedImage && (
        <div className="mt-4">
          <h3 className="text-lg font-semibold mb-2">Preview:</h3>
          <div className="aspect-square w-full bg-gray-700 rounded-lg overflow-hidden mb-4">
            <img src={selectedImage} alt="Selected preview" className="w-full h-full object-cover" />
          </div>
          <button
            onClick={handleGenerateClick}
            disabled={isGenerating}
            className="w-full bg-green-600 hover:bg-green-700 text-white font-bold py-3 px-4 rounded-md transition-all disabled:bg-gray-500 disabled:cursor-not-allowed"
          >
            {isGenerating ? 'Generating...' : 'Generate 3D Model'}
          </button>
        </div>
      )}
    </div>
  );
};