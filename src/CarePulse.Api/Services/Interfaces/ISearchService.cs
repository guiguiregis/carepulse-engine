using CarePulse.Api.Models.Dtos;

namespace CarePulse.Api.Services.Interfaces;

public interface ISearchService
{
    Task<SearchResultsDto> SearchAsync(string? query, CancellationToken cancellationToken = default);
}
